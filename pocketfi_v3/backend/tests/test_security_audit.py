"""Public-launch security regression tests (PocketFi audit, synthetic data only).

Covers: authentication rejection on every protected route, cross-tenant isolation
(synthetic users A and B), job idempotency scoping, admin gating, and runtime
dependency completeness. Requires PostgreSQL (see tests/conftest.py).
"""

from __future__ import annotations

import base64
import json
import re
import uuid
from datetime import date, datetime, timedelta, timezone
from pathlib import Path

import jwt
import pytest
from fastapi.routing import APIRoute

from app.core.config import settings
from app.core.security import get_current_user
from app.models.finance import Account, Asset, BackgroundJob, Goal, Liability, Transaction
from app.models.operations import ReversibleOperation
from main import app
from tests.conftest import _postgres_reachable, auth_headers_for, create_test_profile

pytestmark = pytest.mark.skipif(not _postgres_reachable(), reason="PostgreSQL not reachable for integration tests")

_NIL = "00000000-0000-0000-0000-000000000000"
BACKEND_ROOT = Path(__file__).resolve().parents[1]


def _dependency_calls(dependant) -> list:
    out = []
    for sub in dependant.dependencies:
        out.append(sub.call)
        out.extend(_dependency_calls(sub))
    return out


def _iter_api_routes():
    """Yield (route, path prefix). FastAPI keeps included routers unflattened."""
    for route in app.routes:
        if isinstance(route, APIRoute):
            yield route, ""
            continue
        if type(route).__name__ != "_IncludedRouter":
            continue
        ctx = route.include_context
        prefix = getattr(ctx, "prefix", "") or ""
        for child in ctx.included_router.routes:
            if isinstance(child, APIRoute):
                yield child, prefix


def _protected_routes() -> list[tuple[str, str]]:
    rows: list[tuple[str, str]] = []
    for route, prefix in _iter_api_routes():
        if get_current_user not in _dependency_calls(route.dependant):
            continue
        path = re.sub(r"\{[^}]+\}", _NIL, f"{prefix}{route.path}")
        for method in sorted(route.methods - {"HEAD", "OPTIONS"}):
            rows.append((method, path))
    return rows


def _forged_tokens() -> dict[str, str]:
    now = datetime.now(timezone.utc)
    none_header = base64.urlsafe_b64encode(json.dumps({"alg": "none", "typ": "JWT"}).encode()).rstrip(b"=").decode()
    none_body = base64.urlsafe_b64encode(
        json.dumps({"sub": "user_00000000", "tv": 1, "exp": int((now + timedelta(hours=1)).timestamp())}).encode()
    ).rstrip(b"=").decode()
    return {
        "dev_token": "dev_token_pocketfi",
        "garbage": "not-a-jwt",
        "alg_none": f"{none_header}.{none_body}.",
        "wrong_secret": jwt.encode({"sub": "user_x", "tv": 1, "exp": now + timedelta(hours=1)}, "x" * 40, algorithm="HS256"),
        "expired": jwt.encode(
            {"sub": "user_x", "tv": 1, "exp": now - timedelta(hours=2)}, settings.SECRET_KEY, algorithm=settings.JWT_ALGORITHM
        ),
    }


# --------------------------------------------------------------------------- #
# Authentication
# --------------------------------------------------------------------------- #
def test_protected_route_inventory_is_nontrivial():
    assert len(_protected_routes()) > 100


def test_every_protected_route_rejects_missing_token(api_client):
    failures = []
    for method, path in _protected_routes():
        res = api_client.request(method, path, json={})
        if res.status_code != 401:
            failures.append((method, path, res.status_code))
    assert not failures, failures


@pytest.mark.parametrize("label", ["dev_token", "garbage", "alg_none", "wrong_secret", "expired"])
def test_every_protected_route_rejects_forged_or_expired_tokens(api_client, label):
    token = _forged_tokens()[label]
    failures = []
    for method, path in _protected_routes():
        res = api_client.request(method, path, json={}, headers={"Authorization": f"Bearer {token}"})
        if res.status_code != 401:
            failures.append((method, path, res.status_code))
    assert not failures, failures


def test_revoked_token_version_is_rejected(api_client, db):
    profile = create_test_profile(db)
    headers = auth_headers_for(db, profile)
    assert api_client.get("/api/v1/auth/me", headers=headers).status_code == 200
    profile.token_version = 2
    db.commit()
    assert api_client.get("/api/v1/auth/me", headers=headers).status_code == 401


def test_client_supplied_identity_cannot_override_token(api_client, db):
    a = create_test_profile(db)
    b = create_test_profile(db)
    res = api_client.get(
        "/api/v1/auth/me",
        headers={**auth_headers_for(db, a), "X-User-Id": b.user_id, "X-User-Email": b.email},
        params={"user_id": b.user_id},
    )
    assert res.status_code == 200
    assert res.json()["user_id"] == a.user_id


# --------------------------------------------------------------------------- #
# Admin gating
# --------------------------------------------------------------------------- #
def test_admin_routes_forbidden_for_regular_user(api_client, db):
    profile = create_test_profile(db)
    headers = auth_headers_for(db, profile)
    failures = []
    for route in app.routes:
        if not isinstance(route, APIRoute) or "/admin/" not in route.path + "/":
            continue
        if get_current_user not in _dependency_calls(route.dependant):
            continue
        path = re.sub(r"\{[^}]+\}", _NIL, route.path)
        for method in sorted(route.methods - {"HEAD", "OPTIONS"}):
            res = api_client.request(method, path, json={}, headers=headers)
            # 422 = empty-body validation before check_admin; still must not succeed.
            if res.status_code not in (401, 403, 422):
                failures.append((method, path, res.status_code))
    assert not failures, failures


# --------------------------------------------------------------------------- #
# Cross-tenant isolation (synthetic users A and B)
# --------------------------------------------------------------------------- #
@pytest.fixture
def tenants(db):
    a = create_test_profile(db)
    b = create_test_profile(db)
    acct = Account(user_id=a.user_id, name="CANARY-ACCOUNT-A", type="bank", balance=1000)
    db.add(acct)
    db.flush()
    tx = Transaction(
        user_id=a.user_id,
        account_id=acct.id,
        amount=250,
        type="expense",
        category="General",
        merchant="CANARY-MERCHANT-A",
        transaction_date=date.today(),
    )
    asset = Asset(user_id=a.user_id, name="CANARY-ASSET-A", asset_class="equity")
    liab = Liability(user_id=a.user_id, name="CANARY-LIAB-A", liability_type="loan")
    goal = Goal(user_id=a.user_id, title="CANARY-GOAL-A", target_amount=100000, target_year=date.today().year + 5)
    job = BackgroundJob(user_id=a.user_id, job_type="reconciliation", status="failed")
    db.add_all([tx, asset, liab, goal, job])
    db.commit()
    for obj in (acct, tx, asset, liab, goal, job):
        db.refresh(obj)
    return {
        "a": a,
        "b": b,
        "ha": auth_headers_for(db, a),
        "hb": auth_headers_for(db, b),
        "acct": acct,
        "tx": tx,
        "asset": asset,
        "liab": liab,
        "goal": goal,
        "job": job,
    }


def _no_canary(res) -> bool:
    return "CANARY" not in res.text


def test_b_cannot_list_a_data(api_client, tenants):
    for path in (
        "/api/v1/accounts",
        "/api/v1/ledger/transactions",
        "/api/v1/goals",
        "/api/v1/portfolio/assets",
        "/api/v1/portfolio/liabilities",
        "/api/v1/jobs",
        "/api/v1/account/export",
        "/api/v1/ledger/audit-trail",
    ):
        res = api_client.get(path, headers=tenants["hb"])
        assert res.status_code in (200, 404), (path, res.status_code)
        assert _no_canary(res), path


def test_b_cannot_mutate_a_resources(api_client, tenants, db):
    t = tenants
    hb = t["hb"]
    attempts = [
        ("PUT", f"/api/v1/accounts/{t['acct'].id}", {"name": "HACKED"}),
        ("DELETE", f"/api/v1/accounts/{t['acct'].id}", None),
        ("PUT", f"/api/v1/ledger/transactions/{t['tx'].id}", {"amount": 1}),
        ("DELETE", f"/api/v1/ledger/transactions/{t['tx'].id}", None),
        ("PUT", f"/api/v1/portfolio/assets/{t['asset'].id}", {"name": "HACKED"}),
        ("DELETE", f"/api/v1/portfolio/assets/{t['asset'].id}", None),
        ("PUT", f"/api/v1/portfolio/liabilities/{t['liab'].id}", {"name": "HACKED"}),
        ("DELETE", f"/api/v1/portfolio/liabilities/{t['liab'].id}", None),
        ("PUT", f"/api/v1/goals/{t['goal'].id}", {"title": "HACKED"}),
        ("DELETE", f"/api/v1/goals/{t['goal'].id}", None),
        ("GET", f"/api/v1/jobs/{t['job'].id}", None),
        ("POST", f"/api/v1/jobs/{t['job'].id}/retry", None),
        ("POST", f"/api/v1/jobs/{t['job'].id}/cancel", None),
    ]
    for method, path, body in attempts:
        res = api_client.request(method, path, json=body, headers=hb)
        assert res.status_code in (403, 404), (method, path, res.status_code, res.text[:200])
        assert _no_canary(res)
    db.expire_all()
    assert db.query(Account).filter(Account.id == t["acct"].id).one().name == "CANARY-ACCOUNT-A"
    assert db.query(Transaction).filter(Transaction.id == t["tx"].id).one().amount == 250
    assert db.query(Goal).filter(Goal.id == t["goal"].id).one().title == "CANARY-GOAL-A"
    assert db.query(BackgroundJob).filter(BackgroundJob.id == t["job"].id).one().status == "failed"


def test_b_cannot_attach_transaction_to_a_account(api_client, tenants):
    t = tenants
    res = api_client.post(
        "/api/v1/ledger/transactions",
        headers=t["hb"],
        json={"account_id": str(t["acct"].id), "amount": 5, "type": "expense", "category": "General"},
    )
    assert res.status_code in (400, 403, 404), res.text


def test_b_cannot_propose_changes_to_a_transaction(api_client, tenants):
    t = tenants
    res = api_client.post(
        "/api/v1/ledger/proposals",
        headers=t["hb"],
        json={
            "proposal_type": "transaction_recategorize",
            "transaction_id": str(t["tx"].id),
            "changes": {"category": "Hacked"},
            "reason": "x",
        },
    )
    assert res.status_code == 404
    res = api_client.post(
        "/api/v1/ai/proposals",
        headers=t["hb"],
        json={"transaction_id": str(t["tx"].id), "changes": {"category": "Hacked"}, "reason": "x"},
    )
    assert res.status_code == 404


def test_b_cannot_read_or_apply_a_proposal(api_client, tenants, db):
    t = tenants
    created = api_client.post(
        "/api/v1/ledger/proposals",
        headers=t["ha"],
        json={
            "proposal_type": "transaction_recategorize",
            "transaction_id": str(t["tx"].id),
            "changes": {"category": "Food & Dining"},
            "reason": "synthetic",
        },
    )
    assert created.status_code == 200, created.text
    pid = created.json()["proposal_id"]
    assert api_client.get(f"/api/v1/ledger/proposals/{pid}", headers=t["hb"]).status_code == 404
    assert api_client.post(f"/api/v1/ledger/proposals/{pid}/apply", headers=t["hb"], json={}).status_code == 404
    db.expire_all()
    op = db.query(ReversibleOperation).filter(ReversibleOperation.id == uuid.UUID(pid)).one()
    assert op.status == "PROPOSED"


def test_job_idempotency_key_is_scoped_per_user(api_client, tenants, db):
    """PF-SEC-003: B reusing A's idempotency key must not receive or alias A's job."""
    t = tenants
    key = f"audit-key-{uuid.uuid4().hex}"
    first = api_client.post(
        "/api/v1/jobs", headers=t["ha"], json={"job_type": "reconciliation", "idempotency_key": key, "payload": {}}
    )
    assert first.status_code == 200, first.text
    second = api_client.post(
        "/api/v1/jobs", headers=t["hb"], json={"job_type": "reconciliation", "idempotency_key": key, "payload": {}}
    )
    assert second.status_code in (200, 409), second.text
    if second.status_code == 200:
        assert second.json()["id"] != first.json()["id"]
    db.expire_all()
    job_b = db.query(BackgroundJob).filter(BackgroundJob.user_id == t["b"].user_id).all()
    assert all(j.user_id == t["b"].user_id for j in job_b)


def test_job_type_is_allowlisted(api_client, tenants):
    """PF-SEC-004: arbitrary job_type strings must be rejected."""
    res = api_client.post(
        "/api/v1/jobs", headers=tenants["ha"], json={"job_type": "../../etc/passwd", "payload": {}}
    )
    assert res.status_code == 400, res.text


def test_offline_sync_cannot_target_other_users_account(api_client, tenants):
    t = tenants
    res = api_client.post(
        "/api/v1/sync/offline-mutations",
        headers=t["hb"],
        json={
            "mutations": [
                {
                    "local_id": "l1",
                    "idempotency_key": f"offline:{uuid.uuid4().hex}",
                    "operation": "create_transaction",
                    "payload": {"account_id": str(t["acct"].id), "amount": 10, "type": "expense", "category": "General"},
                }
            ]
        },
    )
    assert res.status_code == 200
    assert res.json()["results"][0]["status"] != "applied"


def test_offline_sync_errors_do_not_leak_internals(api_client, tenants):
    res = api_client.post(
        "/api/v1/sync/offline-mutations",
        headers=tenants["hb"],
        json={
            "mutations": [
                {
                    "local_id": "l2",
                    "idempotency_key": f"offline:{uuid.uuid4().hex}",
                    "operation": "create_transaction",
                    "payload": {"amount": "not-a-number", "type": "expense"},
                }
            ]
        },
    )
    assert res.status_code == 200
    detail = str(res.json()["results"][0].get("detail", ""))
    assert "Traceback" not in detail and "sqlalchemy" not in detail.lower() and "psycopg" not in detail.lower()


# --------------------------------------------------------------------------- #
# Financial integrity of the proposal -> apply boundary
# --------------------------------------------------------------------------- #
@pytest.mark.parametrize(
    "changes",
    [
        {"type": "not-a-real-type"},
        {"amount": "NaN"},
        {"amount": "inf"},
        {"amount": "abc"},
        {"category": {"nested": "object"}},
    ],
)
def test_proposal_apply_rejects_invalid_changes(api_client, tenants, db, changes):
    """PF-FIN-001: stored proposals must be validated before they mutate the ledger."""
    t = tenants
    created = api_client.post(
        "/api/v1/ledger/proposals",
        headers=t["ha"],
        json={
            "proposal_type": "transaction_update",
            "transaction_id": str(t["tx"].id),
            "changes": changes,
            "reason": "synthetic",
        },
    )
    if created.status_code != 200:
        assert created.status_code in (400, 422)
        return
    pid = created.json()["proposal_id"]
    applied = api_client.post(f"/api/v1/ledger/proposals/{pid}/apply", headers=t["ha"], json={})
    assert applied.status_code in (400, 422), (changes, applied.status_code, applied.text[:200])
    db.expire_all()
    tx = db.query(Transaction).filter(Transaction.id == t["tx"].id).one()
    assert tx.type == "expense" and float(tx.amount) == 250.0
    assert db.query(Account).filter(Account.id == t["acct"].id).one().balance == 1000


# --------------------------------------------------------------------------- #
# Unauthenticated resource limits
# --------------------------------------------------------------------------- #
def test_public_sms_parser_enforces_input_length(api_client):
    """PF-SEC-005: unauthenticated endpoint must bound its input size."""
    res = api_client.post("/api/v1/parser/sms", json={"sms_text": "Rs 10 debited at " + "a" * 100_000})
    assert res.status_code in (400, 413, 422)


# --------------------------------------------------------------------------- #
# Supply chain: the production image installs requirements.lock.txt only
# --------------------------------------------------------------------------- #
def _names(path: Path) -> set[str]:
    out = set()
    for line in path.read_text().splitlines():
        line = line.strip()
        if not line or line.startswith("#"):
            continue
        out.add(re.split(r"[<>=!\[ ;]", line, maxsplit=1)[0].lower().replace("_", "-"))
    return out


def test_lockfile_contains_every_runtime_requirement():
    """PF-OPS-001: Docker installs the lockfile; every direct requirement must be pinned in it."""
    missing = _names(BACKEND_ROOT / "requirements.txt") - _names(BACKEND_ROOT / "requirements.lock.txt")
    assert not missing, sorted(missing)
