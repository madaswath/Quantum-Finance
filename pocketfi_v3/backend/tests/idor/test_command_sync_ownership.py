"""P1-2: execute_command + offline sync ownership and safe error mapping.

Formerly xfail PoCs: foreign account_id must not write, and sync must not
map ownership/FK failures to 'idempotency conflict' or leak SQL text.
"""

from __future__ import annotations

import uuid

import pytest

from app.models.finance import Account, Transaction
from tests.conftest import _postgres_reachable
from tests.idor.harness import CANARY_BALANCE

pytestmark = pytest.mark.skipif(
    not _postgres_reachable(),
    reason="PostgreSQL not reachable for integration tests",
)


def test_poc_commands_execute_create_transaction_foreign_account(api_client, rich_tenants, db):
    t = rich_tenants
    a_acct_id = str(t["acct_a"].id)
    before_tx_a = db.query(Transaction).filter(Transaction.user_id == t["a"].user_id).count()
    before_tx_b = db.query(Transaction).filter(Transaction.user_id == t["b"].user_id).count()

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
    assert res.status_code == 404, res.text
    detail = str(res.json().get("detail", ""))
    assert "ForeignKeyViolation" not in detail
    assert "fk_tx_account_owner" not in detail
    assert "account" in detail.lower()

    db.expire_all()
    assert db.query(Transaction).filter(Transaction.user_id == t["a"].user_id).count() == before_tx_a
    assert db.query(Transaction).filter(Transaction.user_id == t["b"].user_id).count() == before_tx_b
    assert (
        db.query(Transaction)
        .filter(Transaction.user_id == t["b"].user_id, Transaction.account_id == t["acct_a"].id)
        .count()
        == 0
    )
    a_balance = float(db.query(Account).filter(Account.id == t["acct_a"].id).one().balance)
    assert a_balance == CANARY_BALANCE


def test_poc_offline_sync_create_transaction_foreign_account(api_client, rich_tenants, db):
    t = rich_tenants
    a_acct_id = str(t["acct_a"].id)
    before_tx_b = db.query(Transaction).filter(Transaction.user_id == t["b"].user_id).count()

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
    assert res.status_code == 200, res.text
    result0 = (res.json() or {}).get("results", [{}])[0]
    assert result0.get("status") == "rejected"
    assert result0.get("error_code") == "account_ownership"
    detail = str(result0.get("detail", ""))
    assert "Idempotency conflict" not in detail
    assert "ForeignKeyViolation" not in detail
    assert "fk_tx_account_owner" not in detail

    db.expire_all()
    assert db.query(Transaction).filter(Transaction.user_id == t["b"].user_id).count() == before_tx_b
    assert (
        db.query(Transaction)
        .filter(Transaction.user_id == t["b"].user_id, Transaction.account_id == t["acct_a"].id)
        .count()
        == 0
    )
    a_balance = float(db.query(Account).filter(Account.id == t["acct_a"].id).one().balance)
    assert a_balance == CANARY_BALANCE


def test_sync_constraint_violation_not_labeled_idempotency(api_client, rich_tenants, db, monkeypatch):
    """If IntegrityError still occurs after ownership checks, map to constraint_violation."""
    t = rich_tenants
    from app.api.v1 import sync as sync_mod
    from sqlalchemy.exc import IntegrityError

    def boom(*_a, **_k):
        raise IntegrityError("STATEMENT", {}, Exception("fk_tx_account_owner detail"))

    monkeypatch.setattr(sync_mod, "execute_command", boom)
    res = api_client.post(
        "/api/v1/sync/offline-mutations",
        headers=t["hb"],
        json={
            "mutations": [
                {
                    "local_id": "idor-l2",
                    "idempotency_key": f"offline-idor:{uuid.uuid4().hex}",
                    "operation": "create_transaction",
                    "payload": {
                        "account_id": str(t["acct_b"].id),
                        "amount": 3,
                        "type": "expense",
                        "category": "General",
                    },
                }
            ]
        },
    )
    assert res.status_code == 200, res.text
    result0 = res.json()["results"][0]
    assert result0["status"] == "rejected"
    assert result0["error_code"] == "constraint_violation"
    assert "Idempotency conflict" not in result0["detail"]
    assert "fk_tx_account_owner" not in result0["detail"]
    assert "ForeignKey" not in result0["detail"]
