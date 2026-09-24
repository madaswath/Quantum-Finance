"""Merchant normalization + category assignment for import preview/commit."""

from __future__ import annotations

from sqlalchemy.orm import Session

from app.services.ingestion import jev_category_classify as jev_category_module
from app.services.ingestion.deterministic_category import CategoryAssignment, assign_category_deterministic
from app.services.ingestion.merchant_normalize import MerchantNormalization, normalize_import_merchant
from app.services.ingestion.merchant_rule_service import (
    assignment_from_rule,
    find_matching_merchant_rule,
    list_enabled_merchant_rules,
)
from app.services.ingestion.transaction_nature import TransactionNature, ledger_type_from_nature, should_apply_expense_income_category
from app.services.parser_service import normalize_transaction_category


def category_assignment_public(assignment: CategoryAssignment | None) -> dict | None:
    if not assignment:
        return None
    return {
        "category": assignment.category,
        "subcategory": assignment.subcategory,
        "confidence": assignment.confidence,
        "source": assignment.source,
        "evidence": assignment.evidence,
        "requires_review": assignment.requires_review,
    }


def merchant_public(norm: MerchantNormalization) -> dict:
    return {
        "raw": norm.raw,
        "merchant": norm.merchant,
        "confidence": norm.confidence,
        "evidence": norm.evidence,
    }


def resolve_import_category(
    db: Session,
    *,
    user_id: str,
    narration: str | None,
    nature: TransactionNature,
    raw_category: str | None,
    raw_subcategory: str | None,
    source: str | None,
    known_account_names: set[str],
    merchant_norm: MerchantNormalization | None = None,
) -> tuple[MerchantNormalization, CategoryAssignment | None, str, str | None]:
    """
    Returns (merchant_norm, category_assignment, final_category, final_subcategory).
    """
    norm = merchant_norm or normalize_import_merchant(narration)
    if not should_apply_expense_income_category(nature):
        dest, sub = normalize_transaction_category(
            category=raw_category,
            subcategory=raw_subcategory,
            merchant=norm.merchant or narration,
            source=source,
            tx_type="transfer",
            known_account_names=known_account_names,
        )
        return norm, None, dest, sub

    tx_type = ledger_type_from_nature(nature)
    rules = list_enabled_merchant_rules(db, user_id)
    matched_rule = find_matching_merchant_rule(rules, merchant=norm.merchant, narration=norm.raw)
    legacy_cat, legacy_sub = normalize_transaction_category(
        category=raw_category,
        subcategory=raw_subcategory,
        merchant=norm.merchant or narration,
        source=source,
        tx_type=tx_type,
        known_account_names=known_account_names,
    )
    if matched_rule:
        assignment = assignment_from_rule(matched_rule)
        if matched_rule.merchant_label:
            norm.merchant = matched_rule.merchant_label
    elif raw_category and raw_category.strip() and legacy_cat not in ("Miscellaneous", "Other Income", "Transfer"):
        assignment = CategoryAssignment(
            category=legacy_cat,
            subcategory=legacy_sub,
            confidence="MEDIUM",
            source="statement_column",
            evidence=["csv_category_column"],
        )
    else:
        assignment = assign_category_deterministic(text=norm.merchant or narration or "", tx_type=tx_type)
        assignment.subcategory = legacy_sub
        if assignment.category in ("Miscellaneous", "Other Income"):
            jev = jev_category_module.classify_category_with_jev(
                merchant=norm.merchant or narration or "",
                tx_type=tx_type,
            )
            if jev:
                assignment = jev

    final_cat = assignment.category if assignment else "Miscellaneous"
    final_sub = assignment.subcategory if assignment else None
    final_cat, final_sub = normalize_transaction_category(
        category=final_cat,
        subcategory=final_sub,
        merchant=norm.merchant or narration,
        source=source,
        tx_type=tx_type,
        known_account_names=known_account_names,
    )
    return norm, assignment, final_cat, final_sub
