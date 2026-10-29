"""PoC tests for the two IDOR-audit confirmed gaps.

These tests document exploitable behaviour. A pytest failure with
FAIL(confirmed vuln) in the message is intentional executable proof until
application code is fixed (out of scope for this tests-only pass).
"""

from __future__ import annotations

import uuid

import pytest

from app.models.finance import Account, Asset, LedgerAuditEvent, Transaction
from app.models.events import DomainOutboxEvent
from tests.conftest import _postgres_reachable
from tests.idor.harness import CANARY_A, CANARY_BALANCE

pytestmark = pytest.mark.skipif(not _postgres_reachable(), reason="PostgreSQL not reachable for integration tests")


# --------------------------------------------------------------------------- #
# Gap A — portfolio held_in_account_id cross-tenant write + leakage
# --------------------------------------------------------------------------- #
@pytest.mark.xfail(
    strict=True,
    reason="FAIL(confirmed vuln): held_in_account_id not ownership-checked on POST /portfolio/assets",
)
def test_poc_portfolio_post_held_in_account_id_cross_tenant(api_client, rich_tenants, db):
    """POST /portfolio/assets as B with A's account UUID as held_in_account_id."""
    t = rich_tenants
    a_acct = t["acct_a"]
    payload = {
        "name": f"B-LINKED-{uuid.uuid4().hex[:6]}",
        "asset_class": "equity",
        "current_value": 1234.0,
        "invested_value": 1000.0,
        "held_in_account_id": str(a_acct.id),
    }
    res = api_client.post("/api/v1/portfolio/assets", headers=t["hb"], json=payload)
    print(
        f"\n[PoC A POST] status={res.status_code} body={res.text[:400]}"
    )
    db.expire_all()

    if res.status_code not in (200, 201):
        # Gap closed at create — PASS for security
        assert res.status_code in (400, 403, 404, 422), res.text
        return

    body = res.json()
    asset_id = body.get("id")
    stored = db.query(Asset).filter(Asset.id == asset_id).one()
    linked = str(stored.held_in_account_id) == str(a_acct.id)
    owned_by_b = stored.user_id == t["b"].user_id

    # Leakage probes as B
    leak_hits = _probe_leakage_as_b(api_client, t["hb"], a_acct)

    print(
        f"[PoC A POST] linked_to_A={linked} owned_by_B={owned_by_b} "
        f"leak_hits={leak_hits}"
    )

    if linked and owned_by_b:
        pytest.fail(
            "FAIL(confirmed vuln): POST /portfolio/assets stored A's account UUID as "
            f"held_in_account_id on B's asset (asset_id={asset_id}). "
            f"Leak probes: {leak_hits}"
        )


@pytest.mark.xfail(
    strict=True,
    reason="FAIL(confirmed vuln): held_in_account_id not ownership-checked on PUT /portfolio/assets/{id}",
)
def test_poc_portfolio_put_held_in_account_id_cross_tenant(api_client, rich_tenants, db):
    """PUT /portfolio/assets/{id} as B setting held_in_account_id to A's account."""
    t = rich_tenants
    # Create a clean B-owned asset first
    create = api_client.post(
        "/api/v1/portfolio/assets",
        headers=t["hb"],
        json={
            "name": f"B-ASSET-{uuid.uuid4().hex[:6]}",
            "asset_class": "equity",
            "current_value": 50.0,
            "invested_value": 50.0,
        },
    )
    assert create.status_code in (200, 201), create.text
    asset_id = create.json()["id"]

    res = api_client.put(
        f"/api/v1/portfolio/assets/{asset_id}",
        headers=t["hb"],
        json={"held_in_account_id": str(t["acct_a"].id)},
    )
    print(f"\n[PoC A PUT] status={res.status_code} body={res.text[:400]}")
    db.expire_all()
    stored = db.query(Asset).filter(Asset.id == asset_id).one()
    linked = str(stored.held_in_account_id) == str(t["acct_a"].id)
    leak_hits = _probe_leakage_as_b(api_client, t["hb"], t["acct_a"])
    print(f"[PoC A PUT] linked_to_A={linked} leak_hits={leak_hits}")

    if linked:
        pytest.fail(
            "FAIL(confirmed vuln): PUT /portfolio/assets/{id} accepted A's account UUID "
            f"as held_in_account_id. Leak probes: {leak_hits}"
        )


def _probe_leakage_as_b(api_client, hb, a_acct: Account) -> dict:
    """Call read/aggregate endpoints as B; report whether A's name/balance appears."""
    canary_name = a_acct.name
    balance_token = str(int(float(a_acct.balance)))
    probes = {}
    for path in (
        "/api/v1/portfolio/assets",
        "/api/v1/accounts",
        "/api/v1/dashboard/summary",
        "/api/v1/dashboard/financial-snapshot",
        "/api/v1/dashboard/net-worth-history",
        "/api/v1/dashboard/analytics",
        "/api/v1/account/export",
    ):
        res = api_client.get(path, headers=hb)
        text = res.text
        probes[path] = {
            "status": res.status_code,
            "name_leaked": canary_name in text,
            "balance_token_present": balance_token in text and CANARY_A in text,
            "canary_present": CANARY_A in text,
        }
    return probes


# --------------------------------------------------------------------------- #
# Gap B — commands + offline sync create_transaction with foreign account_id
# --------------------------------------------------------------------------- #
@pytest.mark.xfail(
    strict=True,
    reason="FAIL(confirmed vuln): commands/execute relies on FK; returns 500 SQL detail instead of 404",
)
def test_poc_commands_execute_create_transaction_foreign_account(api_client, rich_tenants, db):
    t = rich_tenants
    a_acct_id = str(t["acct_a"].id)
    before_tx_a = db.query(Transaction).filter(Transaction.user_id == t["a"].user_id).count()
    before_tx_b = db.query(Transaction).filter(Transaction.user_id == t["b"].user_id).count()
    before_audit = db.query(LedgerAuditEvent).count()
    before_outbox = db.query(DomainOutboxEvent).count()

    res = api_client.post(
        "/api/v1/commands/execute",
        headers=t["hb"],
        json={
            "command_type": "create_transaction",
            "payload": {
                "account_id": a_acct_id,
                "amount": 17,
                "type": "expense",
                "category": "General",
                "merchant": "IDOR-CMD",
            },
        },
    )
    print(f"\n[PoC B commands] status={res.status_code} body={res.text[:500]}")
    db.expire_all()

    after_tx_a = db.query(Transaction).filter(Transaction.user_id == t["a"].user_id).count()
    after_tx_b = db.query(Transaction).filter(Transaction.user_id == t["b"].user_id).count()
    b_rows_with_a_acct = (
        db.query(Transaction)
        .filter(Transaction.user_id == t["b"].user_id, Transaction.account_id == t["acct_a"].id)
        .count()
    )
    audit_delta = db.query(LedgerAuditEvent).count() - before_audit
    outbox_delta = db.query(DomainOutboxEvent).count() - before_outbox
    a_balance = float(db.query(Account).filter(Account.id == t["acct_a"].id).one().balance)

    evidence = {
        "status": res.status_code,
        "body": res.text[:500],
        "tx_a_delta": after_tx_a - before_tx_a,
        "tx_b_delta": after_tx_b - before_tx_b,
        "b_rows_with_a_account_id": b_rows_with_a_acct,
        "audit_delta": audit_delta,
        "outbox_delta": outbox_delta,
        "a_balance": a_balance,
        "a_balance_unchanged": a_balance == CANARY_BALANCE,
    }
    print(f"[PoC B commands] evidence={evidence}")

    # Security expectation: must not create a row linking B→A account or mutate A
    if b_rows_with_a_acct > 0 or after_tx_a != before_tx_a or a_balance != CANARY_BALANCE:
        pytest.fail(f"FAIL(confirmed vuln): commands/execute cross-tenant write. evidence={evidence}")

    # App-layer should reject cleanly; DB FK may yield 500/error — still OK if no row
    if res.status_code in (200, 201) and (res.json() or {}).get("status") == "ok":
        pytest.fail(
            "FAIL(confirmed vuln): commands/execute returned ok without ownership check "
            f"(even if FK later blocked). evidence={evidence}"
        )

    # Defense-in-depth / info-disclosure: FK blocks write but app returns 500 with SQL detail
    detail = str((res.json() or {}).get("detail", ""))
    if res.status_code == 500 and ("ForeignKeyViolation" in detail or "fk_tx_account_owner" in detail):
        pytest.fail(
            "FAIL(confirmed vuln): commands/execute lacks app-layer ownership check; "
            "composite FK blocks the write but leaks DB error to client (HTTP 500). "
            f"evidence={evidence}"
        )


@pytest.mark.xfail(
    strict=True,
    reason="FAIL(confirmed vuln): offline sync maps FK ownership miss to misleading idempotency error",
)
def test_poc_offline_sync_create_transaction_foreign_account(api_client, rich_tenants, db):
    t = rich_tenants
    a_acct_id = str(t["acct_a"].id)
    before_tx_b = db.query(Transaction).filter(Transaction.user_id == t["b"].user_id).count()
    before_audit_b = (
        db.query(LedgerAuditEvent).filter(LedgerAuditEvent.user_id == t["b"].user_id).count()
    )
    before_outbox_b = (
        db.query(DomainOutboxEvent).filter(DomainOutboxEvent.user_id == t["b"].user_id).count()
    )

    res = api_client.post(
        "/api/v1/sync/offline-mutations",
        headers=t["hb"],
        json={
            "mutations": [
                {
                    "local_id": "idor-l1",
                    "idempotency_key": f"offline-idor:{uuid.uuid4().hex}",
                    "operation": "create_transaction",
                    "payload": {
                        "account_id": a_acct_id,
                        "amount": 19,
                        "type": "expense",
                        "category": "General",
                        "merchant": "IDOR-SYNC",
                    },
                }
            ]
        },
    )
    print(f"\n[PoC B sync] status={res.status_code} body={res.text[:500]}")
    db.expire_all()

    result0 = (res.json() or {}).get("results", [{}])[0] if res.status_code == 200 else {}
    after_tx_b = db.query(Transaction).filter(Transaction.user_id == t["b"].user_id).count()
    b_rows_with_a_acct = (
        db.query(Transaction)
        .filter(Transaction.user_id == t["b"].user_id, Transaction.account_id == t["acct_a"].id)
        .count()
    )
    audit_delta = (
        db.query(LedgerAuditEvent).filter(LedgerAuditEvent.user_id == t["b"].user_id).count()
        - before_audit_b
    )
    outbox_delta = (
        db.query(DomainOutboxEvent).filter(DomainOutboxEvent.user_id == t["b"].user_id).count()
        - before_outbox_b
    )
    a_balance = float(db.query(Account).filter(Account.id == t["acct_a"].id).one().balance)

    evidence = {
        "http_status": res.status_code,
        "result_status": result0.get("status"),
        "result_detail": str(result0.get("detail", ""))[:300],
        "tx_b_delta": after_tx_b - before_tx_b,
        "b_rows_with_a_account_id": b_rows_with_a_acct,
        "audit_delta_b": audit_delta,
        "outbox_delta_b": outbox_delta,
        "a_balance_unchanged": a_balance == CANARY_BALANCE,
    }
    print(f"[PoC B sync] evidence={evidence}")

    assert a_balance == CANARY_BALANCE
    assert b_rows_with_a_acct == 0, f"FAIL(confirmed vuln): partial row written. {evidence}"

    if result0.get("status") == "applied":
        pytest.fail(f"FAIL(confirmed vuln): offline sync applied foreign account_id. {evidence}")

    # Prefer app-level reject over opaque IntegrityError; document whichever we got
    if result0.get("status") not in ("rejected", "error", "duplicate") and res.status_code == 200:
        # Unexpected shape — still fail if anything applied-like
        if after_tx_b > before_tx_b:
            pytest.fail(f"FAIL(confirmed vuln): tx created for B. {evidence}")

    # Misleading client message when FK blocks cross-tenant account_id
    if result0.get("status") == "error" and "Idempotency conflict" in str(result0.get("detail", "")):
        pytest.fail(
            "FAIL(confirmed vuln): offline sync maps FK ownership failure to misleading "
            f"'Idempotency conflict' (no app-layer account check). evidence={evidence}"
        )
