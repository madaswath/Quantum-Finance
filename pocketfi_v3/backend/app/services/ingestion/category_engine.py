"""Merchant normalization + taxonomy category/subcategory assignment for import."""

from __future__ import annotations

from typing import MutableMapping

from sqlalchemy.orm import Session

from app.services.ingestion.deterministic_category import CategoryAssignment
from app.services.ingestion.merchant_normalize import MerchantNormalization, normalize_import_merchant
from app.services.ingestion.taxonomy_classifier import classify_import_taxonomy
from app.services.ingestion.taxonomy_types import TaxonomyClassification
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


def _legacy_assignment_from_taxonomy(tax: TaxonomyClassification) -> CategoryAssignment:
    return CategoryAssignment(
        category=tax.category,
        subcategory=tax.subcategory,
        confidence=tax.confidence,  # type: ignore[arg-type]
        source=tax.classification_source,
        evidence=tax.evidence,
        requires_review=tax.requires_review,
    )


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
    merchant_taxonomy_cache: MutableMapping[tuple[str, str, str], TaxonomyClassification | None] | None = None,
) -> tuple[MerchantNormalization, CategoryAssignment | None, TaxonomyClassification | None, str, str | None]:
    """
    Returns (merchant_norm, legacy_category_assignment, taxonomy_classification, final_category, final_subcategory).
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
        return norm, None, None, dest, sub

    taxonomy = classify_import_taxonomy(
        db,
        user_id=user_id,
        nature=nature,
        merchant=norm.merchant or "",
        narration=norm.raw or narration or "",
        raw_category=raw_category,
        raw_subcategory=raw_subcategory,
        merchant_taxonomy_cache=merchant_taxonomy_cache,
    )
    assignment = _legacy_assignment_from_taxonomy(taxonomy) if taxonomy else None
    final_cat = taxonomy.category if taxonomy else "Miscellaneous"
    final_sub = taxonomy.subcategory if taxonomy else None
    final_cat, final_sub = normalize_transaction_category(
        category=final_cat,
        subcategory=final_sub,
        merchant=norm.merchant or narration,
        source=source,
        tx_type=ledger_type_from_nature(nature),
        known_account_names=known_account_names,
    )
    return norm, assignment, taxonomy, final_cat, final_sub
