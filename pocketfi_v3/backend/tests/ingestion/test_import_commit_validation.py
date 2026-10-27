"""Stage 12 — authoritative commit-time validation (preview is advisory)."""

from __future__ import annotations

import uuid
from datetime import date

import pytest
from sqlalchemy.orm import Session

from app.models.finance import Account, Transaction
from app.models.import_intelligence import ImportFormatTemplate
from app.services.ingestion.import_commit_service import bind_owned_account_resolutions, commit_import_transactions
from app.services.ingestion.import_commit_validation import (
    ImportCommitValidationError,
    canonical_amount_and_date,
    import_row_idempotency_key,
    resolve_destination_account_id,
    resolve_source_account_id,
    validate_format_template_ownership,
    validate_nature_and_type,
)
from app.services.ingestion.transaction_nature import TransactionNature
from tests.conftest import _postgres_reachable, create_test_profile

requires_postgres = pytest.mark.skipif(
    not _postgres_reachable(),
    reason="PostgreSQL not reachable for import commit DB tests",
)


def test_idempotency_key_stable_for_same_row():
    acc = uuid.uuid4()
    k1 = import_row_idempotency_key(
        user_id="u1",
        account_id=acc,
        tx_date=date(2024, 3, 1),
        amount=1500.0,
        merchant="Amazon",
    )
    k2 = import_row_idempotency_key(
        user_id="u1",
        account_id=acc,
        tx_date=date(2024, 3, 1),
        amount=1500.0,
        merchant="Amazon",
    )
    assert k1 == k2
    assert k1.startswith("csv-import:")


def test_canonical_amount_rejects_zero():
    with pytest.raises(ImportCommitValidationError) as exc:
        canonical_amount_and_date({"amount": 0, "date": "2024-01-01"})
    assert exc.value.code == "invalid_amount"


def test_validate_nature_and_type_blocks_expense_with_transfer_nature():
    with pytest.raises(ImportCommitValidationError) as exc:
        validate_nature_and_type(
            nature=TransactionNature.INTERNAL_TRANSFER,
            tx_type="expense",
            transfer_meta={},
        )
    assert exc.value.code == "nature_type_mismatch"


def _add_bank_account(db: Session, user_id: str, name: str = "Main Bank") -> Account:
    acc = Account(user_id=user_id, name=name, type="bank", balance=0)
    db.add(acc)
    db.commit()
    db.refresh(acc)
    return acc


@requires_postgres
def test_resolve_source_account_rejects_other_users_account(db: Session, seed_profile):
    victim = _add_bank_account(db, seed_profile.user_id, "Victim Bank")
    attacker = create_test_profile(db, email="attacker-commit@test.local")
    _add_bank_account(db, attacker.user_id, "Attacker Bank")
    resolved: dict[str, uuid.UUID] = {"victim bank": victim.id}
    with pytest.raises(ImportCommitValidationError) as exc:
        resolve_source_account_id(
            db,
            attacker.user_id,
            src_name="Victim Bank",
            resolved_account_ids=resolved,
            default_acc_id=None,
        )
    assert exc.value.code == "account_ownership"


@requires_postgres
def test_resolve_destination_rejects_manipulated_to_account_id(db: Session, seed_profile):
    user_a = seed_profile.user_id
    user_b = create_test_profile(db, email="userb-transfer@test.local").user_id
    acc_a = _add_bank_account(db, user_a, "Checking")
    acc_b = _add_bank_account(db, user_b, "Secret Savings")
    with pytest.raises(ImportCommitValidationError) as exc:
        resolve_destination_account_id(
            db,
            user_a,
            to_name="Secret Savings",
            tx_data={"to_account_id": str(acc_b.id)},
            resolved_account_ids={},
        )
    assert exc.value.code in ("transfer_ownership", "transfer_counterpart")
    assert acc_a.id != acc_b.id


@requires_postgres
def test_format_template_must_belong_to_user(db: Session, seed_profile):
    owner = create_test_profile(db, email="template-owner@test.local")
    tpl = ImportFormatTemplate(
        user_id=owner.user_id,
        header_signature="sig-commit-test",
        header_labels_json='["Date","Amount"]',
        column_mapping_json='{"0":"date","1":"amount"}',
    )
    db.add(tpl)
    db.commit()
    db.refresh(tpl)
    with pytest.raises(ImportCommitValidationError) as exc:
        validate_format_template_ownership(db, seed_profile.user_id, str(tpl.id))
    assert exc.value.code == "template_ownership"


@requires_postgres
def test_bind_account_resolution_rejects_foreign_account_id(db: Session, seed_profile):
    foreign = create_test_profile(db, email="foreign-res@test.local")
    foreign_acc = _add_bank_account(db, foreign.user_id, "Foreign")
    with pytest.raises(ImportCommitValidationError) as exc:
        bind_owned_account_resolutions(
            db,
            seed_profile.user_id,
            {"CSV Source": {"action": "existing", "account_id": str(foreign_acc.id)}},
            {},
        )
    assert exc.value.code == "account_ownership"


@requires_postgres
def test_commit_idempotent_replay_skips_second_insert(db: Session, seed_profile):
    user_id = seed_profile.user_id
    acc = _add_bank_account(db, user_id)
    resolved = {acc.name.lower(): acc.id}
    row = {
        "date": "2024-06-10",
        "amount": 250.0,
        "merchant": "Coffee Shop",
        "source": acc.name,
        "type": "expense",
        "direction": "debit",
        "category": "Food & Dining",
        "subcategory": "Cafes & Snacks",
        "taxonomy_classification": {
            "category_id": "Food",
            "category": "Food & Dining",
            "subcategory": "Cafes & Snacks",
        },
    }
    kwargs = dict(
        user_id=user_id,
        transactions_to_import=[row],
        resolved_account_ids=resolved,
        all_accounts=[acc],
        known_account_names={acc.name},
        default_acc_id=acc.id,
    )
    first = commit_import_transactions(db, **kwargs)
    assert first["imported_count"] == 1
    assert first["idempotent_replays"] == 0
    second = commit_import_transactions(db, **kwargs)
    assert second["imported_count"] == 0
    assert second["idempotent_replays"] == 1
    count = db.query(Transaction).filter(Transaction.user_id == user_id).count()
    assert count == 1


@requires_postgres
def test_commit_invalid_taxonomy_records_failed_row(db: Session, seed_profile):
    user_id = seed_profile.user_id
    acc = _add_bank_account(db, user_id)
    resolved = {acc.name.lower(): acc.id}
    row = {
        "date": "2024-06-11",
        "amount": 99.0,
        "merchant": "Bad Taxonomy Shop",
        "source": acc.name,
        "type": "expense",
        "direction": "debit",
        "taxonomy_classification": {
            "category_id": "Housing",
            "category": "Housing & Utilities",
            "subcategory": "Supermarket Groceries",
        },
    }
    result = commit_import_transactions(
        db,
        user_id=user_id,
        transactions_to_import=[row],
        resolved_account_ids=resolved,
        all_accounts=[acc],
        known_account_names={acc.name},
        default_acc_id=acc.id,
    )
    assert result["imported_count"] == 0
    assert result["failed_rows"] == 1
    assert result["errors"][0]["code"] == "invalid_taxonomy"
    assert db.query(Transaction).filter(Transaction.user_id == user_id, Transaction.merchant == "Bad Taxonomy Shop").count() == 0
