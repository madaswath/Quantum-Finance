"""Concurrent import commits — idempotency and DB constraints must win."""

from __future__ import annotations

from concurrent.futures import ThreadPoolExecutor, as_completed

import pytest
from fastapi.testclient import TestClient
from sqlalchemy.orm import Session

from app.core.database import SessionLocal
from app.models.finance import Account, Transaction
from app.services.ingestion.import_commit_service import commit_import_transactions
from tests.conftest import _postgres_reachable, auth_headers_for, create_test_profile

requires_postgres = pytest.mark.skipif(
    not _postgres_reachable(),
    reason="PostgreSQL required for import concurrency tests",
)


def _account(db: Session, user_id: str, name: str = "Concurrent Bank") -> Account:
    acc = Account(user_id=user_id, name=name, type="bank", balance=0)
    db.add(acc)
    db.commit()
    db.refresh(acc)
    return acc


def _expense_row(acc_name: str, merchant: str, amount: float = 1500.0) -> dict:
    return {
        "date": "2024-09-01",
        "amount": amount,
        "merchant": merchant,
        "source": acc_name,
        "type": "expense",
        "direction": "debit",
        "taxonomy_classification": {
            "category_id": "Food",
            "category": "Food & Dining",
            "subcategory": "Restaurant Dining",
        },
    }


def _commit_once(user_id: str, acc_id, acc_name: str, merchant: str) -> dict:
    session = SessionLocal()
    try:
        acc = session.query(Account).filter(Account.id == acc_id).one()
        return commit_import_transactions(
            session,
            user_id=user_id,
            transactions_to_import=[_expense_row(acc_name, merchant)],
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
    merchant = "Concurrent Import Row"
    with ThreadPoolExecutor(max_workers=4) as pool:
        futures = [pool.submit(_commit_once, user_id, acc.id, acc.name, merchant) for _ in range(4)]
        results = [f.result() for f in as_completed(futures)]
    imported = sum(r["imported_count"] for r in results)
    replays = sum(r["idempotent_replays"] for r in results)
    assert imported == 1
    assert replays >= 3
    assert (
        db.query(Transaction)
        .filter(Transaction.user_id == user_id, Transaction.merchant == merchant)
        .count()
        == 1
    )


@requires_postgres
def test_parallel_transfer_counterparts_single_pair(db: Session, seed_profile):
    user_id = seed_profile.user_id
    hdfc = _account(db, user_id, "HDFC")
    sbi = _account(db, user_id, "SBI")
    out_row = {
        "date": "2024-09-02",
        "amount": 20000.0,
        "merchant": "NEFT TO SBI",
        "source": "HDFC",
        "type": "transfer",
        "direction": "debit",
        "to_account_name": "SBI",
        "transaction_nature": "INTERNAL_TRANSFER",
        "transfer": {"group_key": "pair-1", "leg_role": "out", "match_quality": "EXACT_TRANSFER_MATCH"},
    }
    in_row = {
        "date": "2024-09-02",
        "amount": 20000.0,
        "merchant": "NEFT FROM HDFC",
        "source": "SBI",
        "type": "income",
        "direction": "credit",
        "transaction_nature": "INTERNAL_TRANSFER",
        "transfer": {"group_key": "pair-1", "leg_role": "in", "match_quality": "EXACT_TRANSFER_MATCH"},
    }

    def _commit_pair():
        session = SessionLocal()
        try:
            resolved = {"hdfc": hdfc.id, "sbi": sbi.id}
            accounts = [hdfc, sbi]
            names = {"HDFC", "SBI"}
            commit_import_transactions(
                session,
                user_id=user_id,
                transactions_to_import=[out_row, in_row],
                resolved_account_ids=resolved,
                all_accounts=accounts,
                known_account_names=names,
                default_acc_id=hdfc.id,
            )
        finally:
            session.close()

    with ThreadPoolExecutor(max_workers=2) as pool:
        list(pool.map(lambda _: _commit_pair(), range(2)))

    txs = db.query(Transaction).filter(Transaction.user_id == user_id, Transaction.amount == 20000).all()
    assert len(txs) == 2


@requires_postgres
def test_two_tab_csv_commit_idempotent(api_client: TestClient, db: Session, seed_profile):
    profile = seed_profile
    headers = auth_headers_for(db, profile)
    acc = _account(db, profile.user_id, "Two Tab Bank")
    body = {
        "account_resolutions": {},
        "transactions": [_expense_row(acc.name, "Two Tab Merchant", 777.0)],
    }
    r1 = api_client.post("/api/v1/parser/csv-commit", json=body, headers=headers)
    r2 = api_client.post("/api/v1/parser/csv-commit", json=body, headers=headers)
    assert r1.status_code == 200
    assert r2.status_code == 200
    assert r1.json()["imported_count"] == 1
    assert r2.json()["imported_count"] == 0 or r2.json()["row_stats"].get("idempotent_replays", 0) >= 1
    assert (
        db.query(Transaction)
        .filter(Transaction.user_id == profile.user_id, Transaction.merchant == "Two Tab Merchant")
        .count()
        == 1
    )
