"""Remember explicit user category corrections (no ML training)."""

from __future__ import annotations

from sqlalchemy.orm import Session

from app.models.import_intelligence import ImportCategorizationRule
from app.services.ingestion.categorization_rule_service import upsert_categorization_rule
from app.services.ingestion.merchant_normalize import normalize_import_merchant
from app.services.ingestion.narration_lexicon import SUBCATEGORY_ALIASES
from app.services.ingestion.pocketfi_taxonomy import (
    expense_category_label,
    income_category_label,
    resolve_expense_category_key,
    resolve_income_main_key,
)
from app.services.ingestion.taxonomy_user_context import build_user_taxonomy_context, validate_taxonomy_pair
from app.services.ingestion.transaction_nature import TransactionNature, should_apply_expense_income_category

_TRANSFER_NATURES = frozenset(
    {
        TransactionNature.INTERNAL_TRANSFER.value,
        TransactionNature.CREDIT_CARD_PAYMENT.value,
        TransactionNature.INVESTMENT_TRANSFER.value,
    }
)


def merchant_pattern_from_text(merchant: str, narration: str | None = None) -> str:
    norm = normalize_import_merchant(narration or merchant)
    base = (norm.merchant or merchant or "").strip().lower()
    if base:
        return base
    return (merchant or "").strip().lower()


def remember_category_for_merchant(
    db: Session,
    *,
    user_id: str,
    merchant: str,
    narration: str | None,
    transaction_nature: str,
    category_key: str,
    subcategory: str,
    category_type: str,
) -> ImportCategorizationRule | None:
    """
    Persist a user-requested rule. Returns None when nature is transfer-like or taxonomy invalid.
    """
    nature_enum = TransactionNature(transaction_nature) if transaction_nature in TransactionNature._value2member_map_ else TransactionNature.UNKNOWN
    if transaction_nature in _TRANSFER_NATURES or not should_apply_expense_income_category(nature_enum):
        return None

    ctx = build_user_taxonomy_context(db, user_id, category_type=category_type)
    if category_type == "expense":
        subcategory = SUBCATEGORY_ALIASES.get((subcategory or "").strip(), subcategory)
    ok, reason = validate_taxonomy_pair(ctx, category_key=category_key, subcategory=subcategory)
    if not ok:
        return None

    pattern = merchant_pattern_from_text(merchant, narration)
    if not pattern:
        return None

    match_type = "exact" if len(pattern.split()) <= 2 else "contains"

    existing_rules = (
        db.query(ImportCategorizationRule)
        .filter(
            ImportCategorizationRule.user_id == user_id,
            ImportCategorizationRule.pattern == pattern,
        )
        .all()
    )
    if existing_rules:
        primary = existing_rules[0]
        primary.category_type = category_type
        primary.category_key = category_key
        primary.subcategory = subcategory
        primary.transaction_nature = transaction_nature
        primary.match_type = match_type
        primary.match_field = "merchant"
        primary.priority = 100
        primary.source = "user_remembered"
        primary.enabled = True
        for dup in existing_rules[1:]:
            dup.enabled = False
        db.commit()
        db.refresh(primary)
        return primary

    row = ImportCategorizationRule(
        user_id=user_id,
        pattern=pattern,
        match_type=match_type,
        match_field="merchant",
        category_type=category_type,
        category_key=category_key,
        subcategory=subcategory,
        transaction_nature=transaction_nature,
        source="user_remembered",
        priority=100,
        enabled=True,
    )
    db.add(row)
    db.commit()
    db.refresh(row)
    return row


def taxonomy_from_commit_row(
    *,
    tx_data: dict,
    tx_type: str,
) -> tuple[str, str, str] | None:
    """Resolve (category_type, category_key, subcategory) from commit payload."""
    tax = tx_data.get("taxonomy_classification") or {}
    if tax.get("category_id") and tax.get("subcategory"):
        category_type = "income" if tx_type == "income" else "expense"
        return category_type, str(tax["category_id"]), str(tax["subcategory"])

    category_label = str(tx_data.get("category") or tax.get("category") or "").strip()
    subcategory = str(tx_data.get("subcategory") or tax.get("subcategory") or "").strip()
    if not category_label or not subcategory:
        return None
    if tx_type == "income":
        key = resolve_income_main_key(category=category_label, subcategory=subcategory)
        _ = income_category_label(key)
        return "income", key, subcategory
    key = resolve_expense_category_key(category_label)
    _ = expense_category_label(key)
    return "expense", key, subcategory
