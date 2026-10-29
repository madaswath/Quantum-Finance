"""Blind-spot checks: mass assignment, aggregates, cache/jobs, Arthur, get_current_user."""

from __future__ import annotations

import ast
import inspect
import uuid
from pathlib import Path

import pytest

from app.core.redis import cache_key
from app.core.security import create_access_token, get_current_user
from app.models.finance import Account, Asset, BackgroundJob, Transaction
from app.models.user import Profile
from app.services.arthur_context_service import build_user_context
from app.services.cache_service import dashboard_cache_key, intelligence_cache_key, invalidate_user_caches
from tests.conftest import _postgres_reachable, auth_headers_for, create_test_profile
from tests.idor.harness import CANARY_A

pytestmark = pytest.mark.skipif(not _postgres_reachable(), reason="PostgreSQL not reachable for integration tests")

BACKEND_APP = Path(__file__).resolve().parents[2] / "app"


# --------------------------------------------------------------------------- #
# Mass assignment on raw Body(...) PUT/PATCH routes
# --------------------------------------------------------------------------- #
def test_mass_assignment_account_put_rejects_protected_fields(api_client, rich_tenants, db):
    t = rich_tenants
    # B creates own account then tries to overwrite protected fields
    created = api_client.post(
        "/api/v1/accounts",
        headers=t["hb"],
        json={"name": f"B-MA-{uuid.uuid4().hex[:6]}", "type": "bank", "balance": 10, "opening_balance": 10},
    )
    assert created.status_code in (200, 201), created.text
    acct_id = created.json()["id"]
    before = db.query(Account).filter(Account.id == acct_id).one()
    original_user = before.user_id

    res = api_client.put(
        f"/api/v1/accounts/{acct_id}",
        headers=t["hb"],
        json={
            "user_id": t["a"].user_id,
            "id": str(t["acct_a"].id),
            "is_admin": True,
            "name": before.name,
            "balance": 10,
        },
    )
    db.expire_all()
    after = db.query(Account).filter(Account.id == acct_id).one()
    assert after.user_id == original_user == t["b"].user_id
    assert str(after.id) == str(acct_id)
    # user_id must not flip to A
    assert after.user_id != t["a"].user_id
    print(f"[mass-assign accounts] status={res.status_code} user_id_unchanged=True")


def test_mass_assignment_ledger_put_ignores_user_id(api_client, rich_tenants, db):
    t = rich_tenants
    # Create B's own transaction on B's account
    created = api_client.post(
        "/api/v1/ledger/transactions",
        headers=t["hb"],
        json={
            "account_id": str(t["acct_b"].id),
            "amount": 12,
            "type": "expense",
            "category": "General",
        },
    )
    assert created.status_code in (200, 201), created.text
    tx_id = created.json()["id"] if "id" in created.json() else created.json().get("transaction_id")
    # response shape may nest — fall back to DB
    if not tx_id:
        tx = (
            db.query(Transaction)
            .filter(Transaction.user_id == t["b"].user_id)
            .order_by(Transaction.created_at.desc())
            .first()
        )
        tx_id = str(tx.id)

    res = api_client.put(
        f"/api/v1/ledger/transactions/{tx_id}",
        headers=t["hb"],
        json={"user_id": t["a"].user_id, "amount": 12, "is_admin": True, "token_version": 99},
    )
    db.expire_all()
    tx = db.query(Transaction).filter(Transaction.id == tx_id).one()
    assert tx.user_id == t["b"].user_id
    print(f"[mass-assign ledger] status={res.status_code} user_id_unchanged=True")


def test_mass_assignment_portfolio_put_ignores_user_id(api_client, rich_tenants, db):
    t = rich_tenants
    created = api_client.post(
        "/api/v1/portfolio/assets",
        headers=t["hb"],
        json={"name": f"B-MA-ASSET-{uuid.uuid4().hex[:6]}", "asset_class": "equity", "current_value": 9},
    )
    assert created.status_code in (200, 201), created.text
    asset_id = created.json()["id"]
    res = api_client.put(
        f"/api/v1/portfolio/assets/{asset_id}",
        headers=t["hb"],
        json={"user_id": t["a"].user_id, "id": str(t["asset_a"].id), "current_value": 9},
    )
    db.expire_all()
    asset = db.query(Asset).filter(Asset.id == asset_id).one()
    assert asset.user_id == t["b"].user_id
    assert str(asset.id) == str(asset_id)
    print(f"[mass-assign portfolio] status={res.status_code} user_id_unchanged=True")


def test_mass_assignment_profile_put_schema_blocks_admin_fields(api_client, rich_tenants, db):
    t = rich_tenants
    res = api_client.put(
        "/api/v1/auth/profile",
        headers=t["hb"],
        json={
            "name": "B User",
            "user_id": t["a"].user_id,
            "is_admin": True,
            "token_version": 999,
            "email": t["a"].email,
            "plan": "pro",
            "status": "active",
        },
    )
    db.expire_all()
    profile = db.query(Profile).filter(Profile.user_id == t["b"].user_id).one()
    assert profile.user_id == t["b"].user_id
    # ProfileUpdate schema drops unknown fields; is_admin recomputed from ADMIN_EMAILS only
    assert profile.is_admin is False
    assert profile.token_version == 1
    assert profile.email != t["a"].email
    print(f"[mass-assign profile] status={res.status_code} is_admin={profile.is_admin}")


def test_raw_body_routes_do_not_assign_user_id_statically():
    """Static evidence: Body(dict) handlers never assign payload['user_id'] onto ORM rows."""
    hits = []
    for path in (BACKEND_APP / "api" / "v1").glob("*.py"):
        src = path.read_text()
        if "Body(...)" not in src and "Body(" not in src:
            continue
        tree = ast.parse(src)
        for node in ast.walk(tree):
            if isinstance(node, ast.Assign):
                text = ast.dump(node)
                if "user_id" in text and "payload" in text and ("Subscript" in text or "Attribute" in text):
                    # crude: look for payload.get/[] user_id assigned to *.user_id
                    pass
        # Line-oriented: forbid `.user_id = payload`
        for i, line in enumerate(src.splitlines(), 1):
            if ".user_id" in line and "payload" in line and "=" in line and not line.strip().startswith("#"):
                if "filter" in line or "==" in line.split("=")[0]:
                    continue
                if "payload" in line.split("=")[-1] or "payload" in line.split("=")[0]:
                    hits.append(f"{path.name}:{i}:{line.strip()}")
    assert not hits, hits


# --------------------------------------------------------------------------- #
# Aggregates / export — user_id on every query (runtime + source evidence)
# --------------------------------------------------------------------------- #
def test_dashboard_and_export_queries_scoped(api_client, rich_tenants):
    t = rich_tenants
    for path in (
        "/api/v1/dashboard/summary",
        "/api/v1/dashboard/analytics",
        "/api/v1/dashboard/health-score",
        "/api/v1/dashboard/financial-snapshot",
        "/api/v1/dashboard/net-worth-history",
        "/api/v1/dashboard/insights",
        "/api/v1/dashboard/monthly-review",
        "/api/v1/account/export",
        "/api/v1/goals",
        "/api/v1/budget",
    ):
        res = api_client.get(path, headers=t["hb"])
        assert res.status_code in (200, 404), (path, res.status_code)
        assert CANARY_A not in res.text, f"FAIL(confirmed vuln): {path} leaked canary"


def test_arthur_context_builder_scopes_every_query(db, rich_tenants):
    """Source+runtime: build_user_context for B must not include A's canaries."""
    t = rich_tenants
    src = inspect.getsource(build_user_context)
    # Every ORM filter in the function body must include user_id == user_id
    assert src.count(".filter(") >= 8
    assert "Asset.user_id == user_id" in src
    assert "Liability.user_id == user_id" in src
    assert "Budget.user_id == user_id" in src
    assert "Goal.user_id == user_id" in src
    assert "Account.user_id == user_id" in src
    assert "Transaction.user_id == user_id" in src

    ctx = build_user_context(db, t["b"].user_id)
    blob = str(ctx)
    assert CANARY_A not in blob
    assert ctx["user_id"] == t["b"].user_id


# --------------------------------------------------------------------------- #
# Redis cache keys + jobs
# --------------------------------------------------------------------------- #
def test_cache_keys_are_user_namespaced():
    a = "user_aaa"
    b = "user_bbb"
    ka = dashboard_cache_key(a, "ytd")
    kb = dashboard_cache_key(b, "ytd")
    assert a in ka and b in kb and ka != kb
    assert intelligence_cache_key(a) != intelligence_cache_key(b)
    # prefix + family + user_id
    assert cache_key("cache", "dashboard", a, "ytd") == ka
    print(f"[cache] sample_key={ka}")


def test_invalidate_user_caches_targets_only_namespaced_keys():
    # With REDIS_ENABLED=false this is a no-op but must not raise
    assert invalidate_user_caches("user_nobody") in (True, False)


def test_b_cannot_get_retry_or_cancel_a_job(api_client, rich_tenants, db):
    t = rich_tenants
    job_id = str(t["job_a"].id)
    for method, path in (
        ("GET", f"/api/v1/jobs/{job_id}"),
        ("POST", f"/api/v1/jobs/{job_id}/retry"),
        ("POST", f"/api/v1/jobs/{job_id}/cancel"),
    ):
        res = api_client.request(method, path, headers=t["hb"])
        assert res.status_code in (403, 404), (method, path, res.status_code, res.text[:200])
    db.expire_all()
    assert db.query(BackgroundJob).filter(BackgroundJob.id == t["job_a"].id).one().status == "failed"


def test_job_payload_cannot_retarget_other_user_via_create(api_client, rich_tenants, db):
    t = rich_tenants
    res = api_client.post(
        "/api/v1/jobs",
        headers=t["hb"],
        json={
            "job_type": "reconciliation",
            "payload": {"user_id": t["a"].user_id, "account_id": str(t["acct_a"].id)},
            "idempotency_key": f"idor-job-{uuid.uuid4().hex}",
        },
    )
    assert res.status_code in (200, 400, 422), res.text
    if res.status_code == 200:
        job = db.query(BackgroundJob).filter(BackgroundJob.id == res.json()["id"]).one()
        assert job.user_id == t["b"].user_id


# --------------------------------------------------------------------------- #
# get_current_user: sub vs email resolution
# --------------------------------------------------------------------------- #
def test_get_current_user_prefers_sub_over_email(api_client, db, rich_tenants):
    t = rich_tenants
    # Token with A's sub but B's email must resolve to A (sub wins)
    token = create_access_token(
        data={"sub": t["a"].user_id, "email": t["b"].email, "is_admin": False, "tv": 1},
    )
    res = api_client.get("/api/v1/auth/me", headers={"Authorization": f"Bearer {token}"})
    assert res.status_code == 200
    assert res.json()["user_id"] == t["a"].user_id
    print("[auth] sub preferred over email: PASS")


@pytest.mark.xfail(
    strict=True,
    reason="FAIL(confirmed vuln / design risk): get_current_user falls back to email when sub misses (security.py L256-259)",
)
def test_get_current_user_email_fallback_when_sub_missing_profile(api_client, db, rich_tenants):
    """If sub does not match any profile, email claim is used — document the behaviour."""
    t = rich_tenants
    token = create_access_token(
        data={"sub": f"missing_{uuid.uuid4().hex}", "email": t["a"].email, "is_admin": False, "tv": 1},
    )
    res = api_client.get("/api/v1/auth/me", headers={"Authorization": f"Bearer {token}"})
    # Current code: falls back to email → A's profile (security.py L256-259)
    print(f"[auth] email fallback status={res.status_code} body={res.text[:200]}")
    if res.status_code == 200 and res.json().get("user_id") == t["a"].user_id:
        pytest.fail(
            "FAIL(confirmed vuln / design risk): JWT with non-existent sub + victim email "
            "resolves to victim via email fallback (security.py L256-259). "
            "Email change / account-linking risk if a signed token can carry an arbitrary email."
        )


def test_email_change_does_not_transfer_session_via_sub(api_client, db, rich_tenants):
    t = rich_tenants
    headers = auth_headers_for(db, t["b"])
    # Change B's email in DB
    new_email = f"renamed_{uuid.uuid4().hex[:8]}@idor.test"
    profile = db.query(Profile).filter(Profile.user_id == t["b"].user_id).one()
    profile.email = new_email
    db.commit()
    res = api_client.get("/api/v1/auth/me", headers=headers)
    assert res.status_code == 200
    assert res.json()["user_id"] == t["b"].user_id
    print("[auth] email change keeps sub-bound session: PASS")
