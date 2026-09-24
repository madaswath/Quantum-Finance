"""Import commit must use canonical CommandService mutation path."""

from __future__ import annotations

from datetime import date

import pytest
from sqlalchemy.orm import Session

from app.models.finance import Account, LedgerAuditEvent, Transaction
from app.services.ingestion.import_commit_service import commit_import_transactions
from tests.conftest import _postgres_reachable, create_test_profile

requires_postgres = pytest.mark.skipif(
    not _postgres_reachable(),
    reason="PostgreSQL required for import command-path integration tests",
)


def _account(db: Session, user_id: str) -> Account:
    acc = Account(user_id=user_id, name="Primary", type="bank", balance=0)
    db.add(acc)
    db.commit()
    db.refresh(acc)
    return acc


@requires_postgres
def test_import_commit_emits_ledger_audit_event(db: Session, seed_profile):
    user_id = seed_profile.user_id
    acc = _account(db, user_id)
    row = {
        "date": "2024-08-01",
        "amount": 420.0,
        "merchant": "Audit Path Cafe",
        "source": acc.name,
        "type": "expense",
        "direction": "debit",
        "taxonomy_classification": {
            "category_id": "Food",
            "category": "Food & Dining",
            "subcategory": "Cafes & Snacks",
        },
    }
    before = db.query(LedgerAuditEvent).filter(LedgerAuditEvent.user_id == user_id).count()
    result = commit_import_transactions(
        db,
        user_id=user_id,
        transactions_to_import=[row],
        resolved_account_ids={acc.name.lower(): acc.id},
        all_accounts=[acc],
        known_account_names={acc.name},
        default_acc_id=acc.id,
    )
    assert result["imported_count"] == 1
    tx = db.query(Transaction).filter(Transaction.user_id == user_id, Transaction.merchant == "Audit Path Cafe").one()
    assert tx.source == "csv_import"
    assert tx.idempotency_key
    after = db.query(LedgerAuditEvent).filter(LedgerAuditEvent.user_id == user_id).count()
    assert after == before + 1
