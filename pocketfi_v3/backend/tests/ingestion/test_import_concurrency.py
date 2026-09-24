"""Concurrent import commits — idempotency and DB constraints must win."""

from __future__ import annotations

from concurrent.futures import ThreadPoolExecutor, as_completed

import pytest
from sqlalchemy.orm import Session

from app.core.database import SessionLocal
from app.models.finance import Account, Transaction
from app.services.ingestion.import_commit_service import commit_import_transactions
from tests.conftest import _postgres_reachable, create_test_profile

requires_postgres = pytest.mark.skipif(
    not _postgres_reachable(),
    reason="PostgreSQL required for import concurrency tests",
)


def _account(db: Session, user_id: str) -> Account:
    acc = Account(user_id=user_id, name="Concurrent Bank", type="bank", balance=0)
    db.add(acc)
    db.commit()
    db.refresh(acc)
    return acc


def _commit_once(user_id: str, acc_id, acc_name: str) -> dict:
    session = SessionLocal()
    try:
        acc = session.query(Account).filter(Account.id == acc_id).one()
        row = {
            "date": "2024-09-01",
            "amount": 1500.0,
            "merchant": "Concurrent Import Row",
            "source": acc_name,
            "type": "expense",
            "direction": "debit",
            "taxonomy_classification": {
                "category_id": "Food",
                "category": "Food & Dining",
                "subcategory": "Restaurant Dining",
            },
        }
        return commit_import_transactions(
            session,
            user_id=user_id,
            transactions_to_import=[row],
            resolved_account_ids={acc_name.lower(): acc.id},
            all_accounts=[acc],
            known_account_names={acc_name},
            default_acc_id=acc.id,
        )
    finally:
        session.close()


@requires_postgres
def test_parallel_commit_same_row_single_transaction(db: Session, seed_profile):
    user_id = seed_profile.user_id
    acc = _account(db, user_id)
    with ThreadPoolExecutor(max_workers=4) as pool:
        futures = [pool.submit(_commit_once, user_id, acc.id, acc.name) for _ in range(4)]
        results = [f.result() for f in as_completed(futures)]
    imported = sum(r["imported_count"] for r in results)
    replays = sum(r["idempotent_replays"] for r in results)
    assert imported == 1
    assert replays >= 3
    count = (
        db.query(Transaction)
        .filter(Transaction.user_id == user_id, Transaction.merchant == "Concurrent Import Row")
        .count()
    )
    assert count == 1
