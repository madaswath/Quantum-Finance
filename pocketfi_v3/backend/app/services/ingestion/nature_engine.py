"""Orchestrate deterministic + optional Jev transaction nature classification."""

from __future__ import annotations

from app.services.ingestion import jev_nature_classify as jev_nature_module
from app.services.ingestion.transaction_nature import (
    NatureClassification,
    TransactionNature,
    classify_transaction_nature_deterministic,
    ledger_type_from_nature,
)


def classify_import_transaction_nature(
    *,
    narration: str | None,
    merchant: str | None = None,
    raw_direction: str | None = None,
    debit_val: float = 0.0,
    credit_val: float = 0.0,
    source_account_name: str | None = None,
    source_account_type: str | None = None,
    raw_category: str | None = None,
    raw_subcategory: str | None = None,
    known_account_names: set[str] | None = None,
    document_type: str = "bank_transactions",
    allow_jev: bool = True,
) -> NatureClassification:
    result = classify_transaction_nature_deterministic(
        narration=narration,
        merchant=merchant,
        raw_direction=raw_direction,
        debit_val=debit_val,
        credit_val=credit_val,
        source_account_name=source_account_name,
        source_account_type=source_account_type,
        raw_category=raw_category,
        raw_subcategory=raw_subcategory,
        known_account_names=known_account_names,
    )

    if result.nature != TransactionNature.UNKNOWN or result.confidence == "HIGH" or not allow_jev:
        return result

    is_credit = None
    if credit_val > 0 and debit_val == 0:
        is_credit = True
    elif debit_val > 0 and credit_val == 0:
        is_credit = False

    jev = jev_nature_module.classify_nature_with_jev(
        narration=narration or merchant or "",
        is_credit=is_credit,
        document_type=document_type,
    )
    if jev and jev.nature != TransactionNature.UNKNOWN:
        return jev
    if result.nature == TransactionNature.UNKNOWN or result.requires_review:
        return NatureClassification(
            nature=result.nature,
            confidence="REVIEW_REQUIRED",
            evidence=(result.evidence or []) + ["jev_unresolved"],
            requires_review=True,
            source=result.source or "deterministic",
        )
    return result


def resolve_ledger_type_for_import(nature: NatureClassification, *, legacy_type: str) -> str:
    """Prefer nature mapping; fall back to legacy classifier only when nature is confident expense/income/transfer."""
    if nature.nature == TransactionNature.UNKNOWN:
        if nature.requires_review:
            return legacy_type
        return ledger_type_from_nature(nature.nature)
    return ledger_type_from_nature(nature.nature)
