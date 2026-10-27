"""Authoritative validation for CSV/import commit (preview is advisory)."""

from __future__ import annotations

import hashlib
import uuid
from datetime import date

from sqlalchemy.orm import Session

from app.models.finance import Account, Transaction
from app.models.import_intelligence import ImportCategorizationRule, ImportFormatTemplate
from app.services.ingestion.nature_engine import classify_import_transaction_nature, resolve_ledger_type_for_import
from app.services.ingestion.pocketfi_taxonomy import (
    resolve_expense_category_key,
    resolve_income_main_key,
)
from app.services.ingestion.statement_preview import clean_amount_float, parse_date_string
from app.services.ingestion.taxonomy_classifier import classify_import_taxonomy
from app.services.ingestion.taxonomy_user_context import build_user_taxonomy_context, validate_taxonomy_pair
from app.services.ingestion.transaction_nature import (
    NatureClassification,
    TransactionNature,
    should_apply_expense_income_category,
)
from app.services.parser_service import classify_transaction_type, normalize_transaction_category

_TRANSFER_NATURES = frozenset(
    {
        TransactionNature.INTERNAL_TRANSFER.value,
        TransactionNature.CREDIT_CARD_PAYMENT.value,
        TransactionNature.INVESTMENT_TRANSFER.value,
    }
)


class ImportCommitValidationError(Exception):
    def __init__(self, code: str, message: str):
        self.code = code
        self.message = message
        super().__init__(message)


def import_row_idempotency_key(
    *,
    user_id: str,
    account_id: uuid.UUID,
    tx_date: date,
    amount: float,
    merchant: str | None,
) -> str:
    payload = f"{user_id}|{account_id}|{tx_date.isoformat()}|{amount:.2f}|{(merchant or '').strip().lower()[:96]}"
    digest = hashlib.sha256(payload.encode()).hexdigest()[:40]
    return f"csv-import:{digest}"


def ensure_account_owned(db: Session, user_id: str, account_id: uuid.UUID | None) -> Account | None:
    if not account_id:
        return None
    return db.query(Account).filter(Account.id == account_id, Account.user_id == user_id).first()


def resolve_source_account_id(
    db: Session,
    user_id: str,
    *,
    src_name: str,
    resolved_account_ids: dict[str, uuid.UUID],
    default_acc_id: uuid.UUID | None,
) -> uuid.UUID:
    candidate = resolved_account_ids.get(src_name.lower())
    if candidate:
        acc = ensure_account_owned(db, user_id, candidate)
        if not acc:
            raise ImportCommitValidationError("account_ownership", f"Source account not owned by user: {src_name}")
        return acc.id
    if default_acc_id:
        acc = ensure_account_owned(db, user_id, default_acc_id)
        if acc:
            return acc.id
    raise ImportCommitValidationError("account_resolution", f"Could not resolve source account: {src_name}")


def resolve_destination_account_id(
    db: Session,
    user_id: str,
    *,
    to_name: str | None,
    tx_data: dict,
    resolved_account_ids: dict[str, uuid.UUID],
) -> uuid.UUID | None:
    if not to_name:
        return None
    candidate = resolved_account_ids.get(str(to_name).lower())
    if not candidate:
        raw_id = tx_data.get("to_account_id")
        try:
            candidate = uuid.UUID(str(raw_id)) if raw_id else None
        except Exception:
            candidate = None
    if not candidate:
        raise ImportCommitValidationError("transfer_counterpart", "Transfer counterpart account could not be resolved")
    acc = ensure_account_owned(db, user_id, candidate)
    if not acc:
        raise ImportCommitValidationError("transfer_ownership", "Transfer counterpart is not owned by this user")
    return acc.id


def server_duplicate_check(
    db: Session,
    user_id: str,
    *,
    tx_date: date,
    amount: float,
    merchant: str | None,
) -> bool:
    key = f"{tx_date}_{amount:.2f}_{(merchant or '').lower()}"
    existing = (
        db.query(Transaction)
        .filter(
            Transaction.user_id == user_id,
            Transaction.transaction_date == tx_date,
            Transaction.amount == amount,
        )
        .all()
    )
    for tx in existing:
        dup_key = f"{tx.transaction_date}_{float(tx.amount):.2f}_{(tx.merchant or '').lower()}"
        if dup_key == key:
            return True
    return False


def validate_nature_and_type(
    *,
    nature: TransactionNature,
    tx_type: str,
    transfer_meta: dict,
) -> None:
    if tx_type == "transfer" and nature.value not in _TRANSFER_NATURES and not transfer_meta:
        raise ImportCommitValidationError("nature_type_mismatch", "Transfer row has non-transfer nature")
    if tx_type in ("income", "expense") and nature.value in _TRANSFER_NATURES:
        raise ImportCommitValidationError("nature_type_mismatch", "Income/expense row cannot use transfer nature")


def _commit_narration(tx_data: dict, merchant: str = "") -> str:
    """CSV note plus merchant, skipping the generic import banner."""
    note = str(tx_data.get("note") or tx_data.get("description") or "").strip()
    if note.lower().startswith("csv import from"):
        note = ""
    merchant_text = str(merchant or tx_data.get("merchant") or "").strip()
    parts: list[str] = []
    for part in (note, merchant_text):
        if part and part not in parts:
            parts.append(part)
    return " ".join(parts)


def authoritative_category_fields(
    db: Session,
    user_id: str,
    *,
    tx_data: dict,
    tx_type: str,
    nature: TransactionNature,
    src_name: str,
    known_account_names: set[str],
    merchant: str,
) -> tuple[str, str | None]:
    if tx_type == "transfer":
        cat, sub = normalize_transaction_category(
            category=tx_data.get("raw_category") or tx_data.get("category"),
            subcategory=tx_data.get("raw_subcategory") or tx_data.get("subcategory"),
            merchant=merchant,
            source=src_name,
            tx_type="transfer",
            known_account_names=known_account_names,
        )
        return cat, sub

    if nature in _TRANSFER_NATURES:
        cat, sub = normalize_transaction_category(
            category=tx_data.get("category"),
            subcategory=tx_data.get("subcategory"),
            merchant=merchant,
            source=src_name,
            tx_type="transfer",
            known_account_names=known_account_names,
        )
        return cat, sub

    tax = classify_import_taxonomy(
        db,
        user_id=user_id,
        nature=nature,
        merchant=merchant,
        narration=_commit_narration(tx_data, merchant),
        raw_category=tx_data.get("raw_category") or tx_data.get("category"),
        raw_subcategory=tx_data.get("raw_subcategory") or tx_data.get("subcategory"),
    )
    if tax:
        category_type = "income" if tx_type == "income" else "expense"
        ctx = build_user_taxonomy_context(db, user_id, category_type=category_type)
        ok, reason = validate_taxonomy_pair(ctx, category_key=tax.category_id, subcategory=tax.subcategory)
        if not ok:
            raise ImportCommitValidationError("invalid_taxonomy", reason)
        return tax.category, tax.subcategory

    tax_blob = tx_data.get("taxonomy_classification") or {}
    cat_label = str(tax_blob.get("category") or tx_data.get("category") or "").strip()
    sub = str(tax_blob.get("subcategory") or tx_data.get("subcategory") or "").strip() or None
    if not cat_label:
        cat_label, sub = normalize_transaction_category(
            category=tx_data.get("category"),
            subcategory=tx_data.get("subcategory"),
            merchant=merchant,
            source=src_name,
            tx_type=tx_type,
            known_account_names=known_account_names,
        )
    category_type = "income" if tx_type == "income" else "expense"
    ctx = build_user_taxonomy_context(db, user_id, category_type=category_type)
    if category_type == "expense":
        cat_key = tax_blob.get("category_id") or resolve_expense_category_key(cat_label)
    else:
        cat_key = tax_blob.get("category_id") or resolve_income_main_key(category=cat_label, subcategory=sub)
    if sub:
        ok, reason = validate_taxonomy_pair(ctx, category_key=str(cat_key), subcategory=sub)
        if not ok:
            raise ImportCommitValidationError("invalid_taxonomy", reason)
    return cat_label, sub


def recompute_nature_at_commit(
    *,
    tx_data: dict,
    src_name: str,
    acc_row: Account | None,
    known_account_names: set[str],
) -> TransactionNature:
    direction_raw = tx_data.get("direction_raw") or tx_data.get("direction") or ""
    raw_cat = tx_data.get("raw_category") or tx_data.get("category", "")
    raw_subcat = tx_data.get("raw_subcategory") or tx_data.get("subcategory", "")
    nature_result = classify_import_transaction_nature(
        narration=_commit_narration(tx_data),
        merchant=tx_data.get("merchant"),
        raw_direction=direction_raw,
        source_account_name=src_name,
        source_account_type=acc_row.type if acc_row else None,
        raw_category=raw_cat,
        raw_subcategory=raw_subcat,
        known_account_names=known_account_names,
    )
    transfer_meta = tx_data.get("transfer") or {}
    if transfer_meta.get("match_quality") not in (None, "", "PENDING_ONE_SIDED"):
        preview_nature = tx_data.get("transaction_nature")
        if preview_nature in _TRANSFER_NATURES:
            return TransactionNature(preview_nature)
        return TransactionNature.INTERNAL_TRANSFER
    return nature_result.nature


def resolve_tx_type_at_commit(
    *,
    tx_data: dict,
    nature: TransactionNature,
    legacy_type: str,
) -> str:
    nature_result = NatureClassification(nature=nature, confidence="MEDIUM", evidence=["commit_recompute"])
    tx_type = resolve_ledger_type_for_import(nature_result, legacy_type=legacy_type)
    if nature in _TRANSFER_NATURES:
        return "transfer"
    preview_tx_type = tx_data.get("type")
    if preview_tx_type in ("income", "expense", "transfer"):
        if preview_tx_type == "transfer" or tx_type == "transfer":
            return "transfer"
        if preview_tx_type in ("income", "expense"):
            return preview_tx_type
    return tx_type


def validate_format_template_ownership(db: Session, user_id: str, template_id: str | None) -> None:
    if not template_id:
        return
    try:
        tid = uuid.UUID(str(template_id))
    except Exception:
        raise ImportCommitValidationError("template_ownership", "Invalid format template id")
    row = db.query(ImportFormatTemplate).filter(ImportFormatTemplate.id == tid, ImportFormatTemplate.user_id == user_id).first()
    if not row:
        raise ImportCommitValidationError("template_ownership", "Format template not accessible")


def validate_categorization_rule_ownership(db: Session, user_id: str, rule_id: str | None) -> None:
    if not rule_id:
        return
    try:
        rid = uuid.UUID(str(rule_id))
    except Exception:
        raise ImportCommitValidationError("rule_ownership", "Invalid categorization rule id")
    row = db.query(ImportCategorizationRule).filter(ImportCategorizationRule.id == rid, ImportCategorizationRule.user_id == user_id).first()
    if not row:
        raise ImportCommitValidationError("rule_ownership", "Categorization rule not accessible")


def find_idempotent_transaction(db: Session, user_id: str, idempotency_key: str) -> Transaction | None:
    return (
        db.query(Transaction)
        .filter(Transaction.user_id == user_id, Transaction.idempotency_key == idempotency_key)
        .first()
    )


def canonical_amount_and_date(tx_data: dict) -> tuple[float, date]:
    amount = clean_amount_float(tx_data.get("amount", 0.0))
    if amount <= 0:
        raise ImportCommitValidationError("invalid_amount", "Amount must be positive")
    tx_date = parse_date_string(tx_data.get("date", "")) or date.today()
    return amount, tx_date
