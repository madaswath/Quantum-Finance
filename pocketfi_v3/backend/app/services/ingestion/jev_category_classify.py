"""Optional Jev fallback for import category (controlled vocabulary)."""

from __future__ import annotations

import json
import logging
from app.core.config import settings
from app.services.ingestion.jev_client import jev_choice_answer, jev_confidence_to_band, jev_configured, jev_systemone_sync
from app.services.ingestion.jev_import_session import get_jev_import_session
from sqlalchemy.orm import Session

from app.services.ingestion.deterministic_category import CategoryAssignment
from app.services.ingestion.pocketfi_taxonomy import resolve_expense_category_key, resolve_income_main_key, subcategory_slug
from app.services.ingestion.privacy_sanitize import sanitize_sample_cell
from app.services.ingestion.taxonomy_types import TaxonomyClassification
from app.services.ingestion.taxonomy_user_context import build_user_taxonomy_context, finalize_taxonomy_pair

logger = logging.getLogger("pocketfi.import.jev_category")

IMPORT_EXPENSE_CATEGORIES = [
    "Food & Dining",
    "Groceries & Essentials",
    "Housing & Utilities",
    "Travel & Transport",
    "Investments & Savings",
    "Shopping & Personal",
    "Health & Medical",
    "Entertainment & Social",
    "Bills & Subscriptions",
    "Education & Learning",
    "Miscellaneous",
]

IMPORT_INCOME_CATEGORIES = [
    "Salary",
    "Interest Income",
    "Rental Income",
    "Business / Freelance",
    "Refunds & Cashbacks",
    "Other Income",
]


def jev_category_enabled() -> bool:
    return bool(getattr(settings, "IMPORT_JEV_CATEGORY_ENABLED", True))


def _legacy_category_criteria(allowed: list[str]) -> dict[str, str]:
    return {cat: f"Spending/income category: {cat}" for cat in allowed}


def classify_category_with_jev(
    *,
    merchant: str,
    tx_type: str,
) -> CategoryAssignment | None:
    if not jev_category_enabled() or not jev_configured():
        return None
    allowed = IMPORT_INCOME_CATEGORIES if tx_type == "income" else IMPORT_EXPENSE_CATEGORIES
    payload = {
        "tx_type": tx_type,
        "allowed_categories": allowed,
        "merchant_fragment": sanitize_sample_cell(merchant),
    }
    questions = {
        "category": {
            "type": "choice",
            "instructions": "Pick the best PocketFi category for this import row.",
            "criteria": _legacy_category_criteria(allowed),
        }
    }
    try:
        response = jev_systemone_sync(state=json.dumps(payload, separators=(",", ":")), questions=questions)
        if not response:
            return None
        choice, jev_conf = jev_choice_answer(response, "category")
        cat = str(choice or "").strip()
        if cat not in allowed:
            return None
        conf = jev_confidence_to_band(jev_conf)
        return CategoryAssignment(
            category=cat,
            confidence=conf,  # type: ignore[arg-type]
            source="jev",
            evidence=["jev_category"],
            requires_review=conf in ("LOW", "REVIEW_REQUIRED"),
        )
    except Exception as exc:
        logger.info("jev category skipped: %s", type(exc).__name__)
        return None


def _allowed_taxonomy_choices(db: Session, user_id: str, *, category_type: str) -> list[dict[str, str]]:
    ctx = build_user_taxonomy_context(db, user_id, category_type=category_type)
    choices: list[dict[str, str]] = []
    for key, meta in ctx.categories.items():
        for sub in meta["subcategories"]:
            choices.append(
                {
                    "category_id": key,
                    "category": meta["label"],
                    "subcategory_id": subcategory_slug(sub),
                    "subcategory": sub,
                }
            )
    return choices


def _pair_choice_key(pair: dict[str, str]) -> str:
    return f"{pair['category_id']}|{pair['subcategory_id']}"


def _taxonomy_criteria(allowed: list[dict[str, str]]) -> dict[str, str]:
    return {
        _pair_choice_key(p): f"{p['category']} — {p['subcategory']}" for p in allowed
    }


def classify_taxonomy_with_jev(
    *,
    db: Session,
    user_id: str,
    merchant: str,
    category_type: str,
) -> TaxonomyClassification | None:
    if not jev_category_enabled() or not jev_configured():
        return None
    fragment = sanitize_sample_cell(merchant)
    cache_key = (user_id, category_type, fragment)
    session = get_jev_import_session()
    if session is not None and cache_key in session.taxonomy_cache:
        return session.taxonomy_cache[cache_key]

    ctx = build_user_taxonomy_context(db, user_id, category_type=category_type)
    allowed = _allowed_taxonomy_choices(db, user_id, category_type=category_type)
    if not allowed:
        return None
    payload = {
        "category_type": category_type,
        "allowed_pairs": allowed[:120],
        "merchant_fragment": fragment,
    }
    pair_keys = {_pair_choice_key(p): p for p in allowed}
    questions = {
        "taxonomy_pair": {
            "type": "choice",
            "instructions": "Pick the best category and subcategory pair for this bank import row.",
            "criteria": _taxonomy_criteria(allowed),
        }
    }
    try:
        response = jev_systemone_sync(state=json.dumps(payload, separators=(",", ":")), questions=questions)
        if not response:
            if session is not None:
                session.taxonomy_cache[cache_key] = None
            return None
        choice, jev_conf = jev_choice_answer(response, "taxonomy_pair")
        match = pair_keys.get(str(choice or "").strip())
        if not match:
            if session is not None:
                session.taxonomy_cache[cache_key] = None
            return None
        conf = jev_confidence_to_band(jev_conf)
        result = finalize_taxonomy_pair(
            ctx,
            category_key=match["category_id"],
            subcategory=match["subcategory"],
            classification_source="jev",
            confidence=conf,
            evidence=["jev_taxonomy"],
            requires_review=conf in ("LOW", "REVIEW_REQUIRED"),
        )
        if session is not None:
            session.taxonomy_cache[cache_key] = result
        return result
    except Exception as exc:
        logger.info("jev taxonomy skipped: %s", type(exc).__name__)
        if session is not None:
            session.taxonomy_cache[cache_key] = None
        return None
