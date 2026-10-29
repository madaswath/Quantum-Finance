"""Two-tenant fixture: users A and B with full resource graphs for IDOR proofs."""

from __future__ import annotations

import uuid
from datetime import date, datetime, timedelta, timezone

import pytest

from app.models.finance import (
    Account,
    Asset,
    BackgroundJob,
    Budget,
    Goal,
    Liability,
    Notification,
    Transaction,
)
from app.models.operations import ReversibleOperation
from tests.conftest import _postgres_reachable, auth_headers_for, create_test_profile

pytestmark = pytest.mark.skipif(not _postgres_reachable(), reason="PostgreSQL not reachable for integration tests")

CANARY_A = "CANARY-A"
CANARY_BALANCE = 7777.0
CANARY_TX_AMOUNT = 333.0


@pytest.fixture
def rich_tenants(db):
    """Users A and B with accounts, txs, assets, goals, budgets, jobs, notifications, proposal."""
    a = create_test_profile(db, email=f"a_{uuid.uuid4().hex[:8]}@idor.test")
    b = create_test_profile(db, email=f"b_{uuid.uuid4().hex[:8]}@idor.test")

    acct_a = Account(
        user_id=a.user_id,
        name=f"{CANARY_A}-ACCOUNT",
        type="bank",
        balance=CANARY_BALANCE,
        opening_balance=CANARY_BALANCE,
        currency="INR",
        is_active=True,
    )
    acct_b = Account(
        user_id=b.user_id,
        name="B-OWN-ACCOUNT",
        type="bank",
        balance=100.0,
        opening_balance=100.0,
        currency="INR",
        is_active=True,
    )
    db.add_all([acct_a, acct_b])
    db.flush()

    tx_a = Transaction(
        user_id=a.user_id,
        account_id=acct_a.id,
        amount=CANARY_TX_AMOUNT,
        type="expense",
        category="General",
        merchant=f"{CANARY_A}-MERCHANT",
        transaction_date=date.today(),
    )
    asset_a = Asset(
        user_id=a.user_id,
        name=f"{CANARY_A}-ASSET",
        asset_class="equity",
        current_value=50000,
        invested_value=40000,
        held_in_account_id=None,
    )
    liab_a = Liability(
        user_id=a.user_id,
        name=f"{CANARY_A}-LIAB",
        liability_type="loan",
        outstanding_amount=10000,
    )
    goal_a = Goal(
        user_id=a.user_id,
        title=f"{CANARY_A}-GOAL",
        target_amount=100000,
        current_amount=1000,
        target_year=date.today().year + 5,
    )
    budget_a = Budget(user_id=a.user_id, category=f"{CANARY_A}-Food", allocated_amount=5000)
    job_a = BackgroundJob(
        user_id=a.user_id,
        job_type="reconciliation",
        status="failed",
        payload='{"seed": true}',
    )
    notif_a = Notification(
        user_id=a.user_id,
        title=f"{CANARY_A}-NOTIF",
        message=f"{CANARY_A} notification body",
        type="duplicate_review",
        status="pending",
    )
    proposal_a = ReversibleOperation(
        user_id=a.user_id,
        operation_type="ledger_proposal",
        status="PROPOSED",
        entity_type="transaction",
        entity_id=None,
        revert_payload='{"proposal_type":"transaction_recategorize","changes":{"category":"Food"}}',
        expires_at=datetime.now(timezone.utc) + timedelta(days=1),
    )
    db.add_all([tx_a, asset_a, liab_a, goal_a, budget_a, job_a, notif_a, proposal_a])
    db.commit()

    for obj in (acct_a, acct_b, tx_a, asset_a, liab_a, goal_a, budget_a, job_a, notif_a, proposal_a):
        db.refresh(obj)

    # Link notification + proposal entity to A's transaction after commit
    notif_a.transaction_id = tx_a.id
    proposal_a.entity_id = tx_a.id
    db.commit()
    db.refresh(notif_a)
    db.refresh(proposal_a)

    return {
        "a": a,
        "b": b,
        "ha": auth_headers_for(db, a),
        "hb": auth_headers_for(db, b),
        "acct_a": acct_a,
        "acct_b": acct_b,
        "tx_a": tx_a,
        "asset_a": asset_a,
        "liab_a": liab_a,
        "goal_a": goal_a,
        "budget_a": budget_a,
        "job_a": job_a,
        "notif_a": notif_a,
        "proposal_a": proposal_a,
    }


def assert_a_unchanged(db, t) -> None:
    db.expire_all()
    assert db.query(Account).filter(Account.id == t["acct_a"].id).one().name == f"{CANARY_A}-ACCOUNT"
    assert float(db.query(Account).filter(Account.id == t["acct_a"].id).one().balance) == CANARY_BALANCE
    assert float(db.query(Transaction).filter(Transaction.id == t["tx_a"].id).one().amount) == CANARY_TX_AMOUNT
    assert db.query(Goal).filter(Goal.id == t["goal_a"].id).one().title == f"{CANARY_A}-GOAL"
    assert db.query(Asset).filter(Asset.id == t["asset_a"].id).one().name == f"{CANARY_A}-ASSET"
    assert db.query(BackgroundJob).filter(BackgroundJob.id == t["job_a"].id).one().status == "failed"
    assert db.query(Notification).filter(Notification.id == t["notif_a"].id).one().status == "pending"
    assert db.query(ReversibleOperation).filter(ReversibleOperation.id == t["proposal_a"].id).one().status == "PROPOSED"


def classify_isolation(status: int, body: str) -> str:
    text = body or ""
    if CANARY_A in text:
        return "FAIL(confirmed vuln)"
    if status in (403, 404):
        return "PASS"
    if status in (400, 422):
        # Validation reject without leaking canary is acceptable isolation
        return "PASS"
    if status in (200, 201, 204):
        # Empty scoped list/filter (e.g. ?account_id=A → total:0) is PASS if no canary
        return "PASS"
    return f"UNCLEAR(status={status})"
