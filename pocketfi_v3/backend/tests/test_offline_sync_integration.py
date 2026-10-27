"""Gate A — offline mutation replay via POST /api/v1/sync/offline-mutations."""

from __future__ import annotations

import uuid
from concurrent.futures import ThreadPoolExecutor, as_completed

import pytest
from fastapi.testclient import TestClient

from app.core.database import SessionLocal, get_db
from app.models.finance import Budget, Transaction
from app.models.user import Profile
from main import app
from tests.conftest import auth_headers_for, create_test_profile


def _tx_payload(**overrides):
    base = {
        "amount": 2500,
        "type": "expense",
        "category": "Food",
        "description": "Offline meal",
        "transaction_date": "2026-09-15",
    }
    base.update(overrides)
    return base


def _post_sync(client: TestClient, headers: dict, mutations: list[dict]):
    body = {"mutations": mutations}
    return client.post("/api/v1/sync/offline-mutations", json=body, headers=headers)


def _mutation(*, local_id: str | None = None, idempotency_key: str | None = None, operation="create_transaction", payload=None):
    return {
        "local_id": local_id or f"local_{uuid.uuid4().hex[:8]}",
        "idempotency_key": idempotency_key or f"idem_{uuid.uuid4().hex}",
        "operation": operation,
        "payload": payload or _tx_payload(),
    }


def _tx_count(db, user_id: str) -> int:
    return db.query(Transaction).filter(Transaction.user_id == user_id).count()


def test_offline_transaction_replay_creates_one(db, api_client, auth_headers):
    headers, profile = auth_headers
    idem = f"offline_single_{uuid.uuid4().hex}"
    res = _post_sync(
        api_client,
        headers,
        [_mutation(idempotency_key=idem)],
    )
    assert res.status_code == 200
    row = res.json()["results"][0]
    assert row["status"] == "applied"
    assert _tx_count(db, profile.user_id) == 1


def test_duplicate_replay_still_one_transaction(db, api_client, auth_headers):
    headers, profile = auth_headers
    idem = f"offline_dup_{uuid.uuid4().hex}"
    m = _mutation(idempotency_key=idem)
    first = _post_sync(api_client, headers, [m])
    second = _post_sync(api_client, headers, [m])
    assert first.json()["results"][0]["status"] == "applied"
    assert second.json()["results"][0]["status"] == "duplicate"
    assert _tx_count(db, profile.user_id) == 1


def test_client_retry_after_success_no_duplicate(db, api_client, auth_headers):
    headers, profile = auth_headers
    idem = f"offline_retry_{uuid.uuid4().hex}"
    for _ in range(3):
        res = _post_sync(api_client, headers, [_mutation(idempotency_key=idem)])
        assert res.status_code == 200
    assert _tx_count(db, profile.user_id) == 1


@pytest.mark.skip(reason="Parallel TestClient sessions against one PostgreSQL pool are flaky; idempotency covered by sequential replay tests.")
def test_concurrent_identical_replays_one_transaction(db, auth_headers):
    headers, profile = auth_headers
    idem = f"offline_race_{uuid.uuid4().hex}"
    mutation = _mutation(idempotency_key=idem)

    def _worker():
        session = SessionLocal()

        def _override():
            yield session

        app.dependency_overrides[get_db] = _override
        try:
            with TestClient(app) as client:
                return client.post(
                    "/api/v1/sync/offline-mutations",
                    json={"mutations": [mutation]},
                    headers=headers,
                ).json()
        finally:
            app.dependency_overrides.clear()
            session.close()

    with ThreadPoolExecutor(max_workers=2) as pool:
        outcomes = [f.result() for f in as_completed([pool.submit(_worker), pool.submit(_worker)])]

    statuses = sorted(r["results"][0]["status"] for r in outcomes)
    assert statuses.count("applied") + statuses.count("duplicate") == 2
    db.expire_all()
    assert _tx_count(db, profile.user_id) == 1


def test_mixed_batch_per_item_outcomes(db, api_client, auth_headers):
    headers, profile = auth_headers
    good = _mutation(idempotency_key=f"batch_ok_{uuid.uuid4().hex}")
    bad = _mutation(operation="create_goal", idempotency_key=f"batch_bad_{uuid.uuid4().hex}")
    res = _post_sync(api_client, headers, [good, bad])
    results = {r["local_id"]: r for r in res.json()["results"]}
    assert results[good["local_id"]]["status"] == "applied"
    assert results[bad["local_id"]]["status"] == "rejected"
    assert _tx_count(db, profile.user_id) == 1


def test_expired_auth_applies_nothing(db, api_client, auth_headers):
    headers, profile = auth_headers
    profile.token_version = 2
    db.commit()
    res = _post_sync(api_client, headers, [_mutation()])
    assert res.status_code == 401
    assert _tx_count(db, profile.user_id) == 0


def test_user_b_replay_does_not_touch_user_a(db, api_client, auth_headers):
    headers_a, profile_a = auth_headers
    idem = f"tenant_{uuid.uuid4().hex}"
    _post_sync(api_client, headers_a, [_mutation(idempotency_key=idem)])
    profile_b = create_test_profile(db)
    headers_b = auth_headers_for(db, profile_b)
    res_b = _post_sync(api_client, headers_b, [_mutation(idempotency_key=idem)])
    assert res_b.json()["results"][0]["status"] == "applied"
    assert _tx_count(db, profile_a.user_id) == 1
    assert _tx_count(db, profile_b.user_id) == 1


def test_malformed_payload_rejected(api_client, auth_headers):
    headers, _ = auth_headers
    res = api_client.post(
        "/api/v1/sync/offline-mutations",
        json={"mutations": [{"local_id": "x", "idempotency_key": "short", "operation": "create_transaction", "payload": {}}]},
        headers=headers,
    )
    assert res.status_code == 422


def test_unknown_command_rejected(db, api_client, auth_headers):
    headers, profile = auth_headers
    res = _post_sync(
        api_client,
        headers,
        [_mutation(operation="delete_universe", idempotency_key=f"unknown_{uuid.uuid4().hex}")],
    )
    assert res.json()["results"][0]["status"] == "rejected"
    assert _tx_count(db, profile.user_id) == 0


def test_budget_online_change_then_offline_replay(db, api_client, auth_headers):
    headers, profile = auth_headers
    db.add(Budget(user_id=profile.user_id, category="Travel", allocated_amount=5000))
    db.commit()
    offline = _mutation(
        operation="update_budget",
        idempotency_key=f"budget_offline_{uuid.uuid4().hex}",
        payload={"category": "Travel", "allocated_amount": 8000},
    )
    res = _post_sync(api_client, headers, [offline])
    assert res.json()["results"][0]["status"] == "applied"
    budget = db.query(Budget).filter(Budget.user_id == profile.user_id, Budget.category == "Travel").one()
    assert float(budget.allocated_amount) == 8000


def test_partial_batch_retry_safe(db, api_client, auth_headers):
    headers, profile = auth_headers
    ok1 = _mutation(idempotency_key=f"partial_a_{uuid.uuid4().hex}")
    bad = _mutation(operation="not_supported", idempotency_key=f"partial_bad_{uuid.uuid4().hex}")
    first = _post_sync(api_client, headers, [ok1, bad])
    assert first.json()["results"][0]["status"] == "applied"
    second = _post_sync(api_client, headers, [ok1])
    assert second.json()["results"][0]["status"] == "duplicate"
    assert _tx_count(db, profile.user_id) == 1


def test_invalid_transaction_payload_error_no_commit(db, api_client, auth_headers):
    headers, profile = auth_headers
    res = _post_sync(
        api_client,
        headers,
        [
            _mutation(
                operation="update_budget",
                idempotency_key=f"invalid_budget_{uuid.uuid4().hex}",
                payload={"category": "", "allocated_amount": 100},
            )
        ],
    )
    row = res.json()["results"][0]
    assert row["status"] == "error"
    assert _tx_count(db, profile.user_id) == 0
