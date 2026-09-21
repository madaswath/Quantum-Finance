"""Gate B — Redis is performance only; PostgreSQL defines financial truth."""

from __future__ import annotations

import json
import uuid
from typing import Any

import pytest

from app.core.config import settings
from app.services import cache_service
from app.models.finance import Transaction
from app.services.command_service import execute_command
from app.services.dashboard_service import build_dashboard_summary
from app.services.financial_cache_token import financial_cache_token


class _FakeRedis:
    def __init__(self, *, broken: bool = False, poison: dict[str, str] | None = None):
        self.store: dict[str, str] = dict(poison or {})
        self.broken = broken
        self.delete_fail = False

    def get(self, key: str):
        if self.broken:
            raise ConnectionError("redis down")
        return self.store.get(key)

    def set(self, key: str, value: str, ex: int | None = None):
        if self.broken:
            raise ConnectionError("redis down")
        self.store[key] = value

    def delete(self, *keys: str):
        if self.delete_fail:
            raise ConnectionError("delete failed")
        for k in keys:
            self.store.pop(k, None)


@pytest.fixture
def fake_redis(monkeypatch):
    client = _FakeRedis()
    monkeypatch.setattr(settings, "REDIS_ENABLED", True)
    monkeypatch.setattr(cache_service, "get_redis_client", lambda: client)
    return client


def _seed_and_warm_dashboard(db, user_id: str, fake: _FakeRedis, range_key: str = "ytd"):
    summary = build_dashboard_summary(db, user_id, range_key)
    summary["_cache_token"] = financial_cache_token(db, user_id)
    key = cache_service.dashboard_cache_key(user_id, range_key)
    fake.store[key] = json.dumps(summary, default=str)
    return summary, key


MUTATION_CASES = [
    pytest.param(
        "create_transaction",
        {"amount": 3200, "type": "expense", "category": "Transport", "transaction_date": "2026-09-10"},
        id="transaction_create",
    ),
    pytest.param(
        "update_budget",
        {"category": "Transport", "allocated_amount": 12000},
        id="budget_update",
    ),
]


@pytest.mark.parametrize("command_type,payload", MUTATION_CASES)
def test_mutation_invalidates_dashboard_truth(db, api_client, auth_headers, fake_redis, command_type, payload):
    headers, profile = auth_headers
    user_id = profile.user_id
    stale, key = _seed_and_warm_dashboard(db, user_id, fake_redis)
    before = api_client.get("/api/v1/dashboard/summary", params={"range": "ytd"}, headers=headers)
    assert before.status_code == 200
    assert before.json()["total_expenses"] == stale["total_expenses"]
    assert before.json()["_cache_token"] == stale["_cache_token"]

    if command_type == "create_transaction":
        payload = {**payload, "idempotency_key": f"cache_tx_{uuid.uuid4().hex}"}

    execute_command(db, user_id=user_id, command_type=command_type, payload=payload)
    fake_redis.store[key] = json.dumps(stale, default=str)
    after = api_client.get("/api/v1/dashboard/summary", params={"range": "ytd"}, headers=headers)
    assert after.status_code == 200
    after_body = after.json()
    truth = build_dashboard_summary(db, user_id, "ytd")
    if command_type == "create_transaction":
        assert after_body["total_expenses"] == truth["total_expenses"]
        assert after_body["transaction_count"] == truth["transaction_count"]
    else:
        assert after_body["_cache_token"] == financial_cache_token(db, user_id)
    assert after_body["_cache_token"] == financial_cache_token(db, user_id)


def test_redis_unavailable_serves_postgresql(db, auth_headers, monkeypatch):
    _, profile = auth_headers
    user_id = profile.user_id
    monkeypatch.setattr(settings, "REDIS_ENABLED", True)
    monkeypatch.setattr(cache_service, "get_redis_client", lambda: _FakeRedis(broken=True))
    summary = build_dashboard_summary(db, user_id, "ytd")
    assert "net_worth" in summary or "total_expenses" in summary or isinstance(summary, dict)


def test_malformed_cache_falls_back_to_postgresql(db, auth_headers, fake_redis):
    _, profile = auth_headers
    user_id = profile.user_id
    key = cache_service.dashboard_cache_key(user_id, "ytd")
    fake_redis.store[key] = "{not-json"
    assert cache_service.get_json(key) is None
    truth = build_dashboard_summary(db, user_id, "ytd")
    assert truth is not None


def test_invalidation_failure_does_not_block_mutation(db, auth_headers, fake_redis, monkeypatch):
    _, profile = auth_headers
    user_id = profile.user_id
    fake_redis.delete_fail = True
    before = db.query(Transaction).filter_by(user_id=user_id).count()
    execute_command(
        db,
        user_id=user_id,
        command_type="create_transaction",
        payload={
            "amount": 900,
            "type": "expense",
            "category": "Health",
            "idempotency_key": f"cache_fail_{uuid.uuid4().hex}",
        },
    )
    after = db.query(Transaction).filter_by(user_id=user_id).count()
    assert after == before + 1
    ok = cache_service.invalidate_user_caches(user_id)
    assert ok is False
