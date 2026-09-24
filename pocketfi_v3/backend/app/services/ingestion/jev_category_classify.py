"""Optional Jev fallback for import category (controlled vocabulary)."""

from __future__ import annotations

import asyncio
import json
import logging
import re

from app.core.config import settings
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


def _run_async(coro):
    try:
        asyncio.get_running_loop()
    except RuntimeError:
        return asyncio.run(coro)
    import concurrent.futures

    with concurrent.futures.ThreadPoolExecutor(max_workers=1) as pool:
        return pool.submit(lambda: asyncio.run(coro)).result()


async def _call_jev(payload: dict) -> str:
    from app.services.llm.llm_provider import complete_with_router

    system = (
        "Assign one spending/income category for a bank import row. JSON only: "
        '{"category":"Food & Dining","confidence":"MEDIUM"}. '
        "category must be from allowed_categories."
    )
    result = await complete_with_router(
        system=system,
        user=json.dumps(payload, separators=(",", ":")),
        task="categorization",
        temperature=0.1,
        max_tokens=96,
    )
    return str(result.get("content") or "")


def classify_category_with_jev(
    *,
    merchant: str,
    tx_type: str,
) -> CategoryAssignment | None:
    if not jev_category_enabled() or not (settings.GROQ_API_KEY or settings.GEMINI_API_KEY):
        return None
    allowed = IMPORT_INCOME_CATEGORIES if tx_type == "income" else IMPORT_EXPENSE_CATEGORIES
    payload = {
        "tx_type": tx_type,
        "allowed_categories": allowed,
        "merchant_fragment": sanitize_sample_cell(merchant),
    }
    try:
        raw = _run_async(_call_jev(payload))
        text = raw.strip()
        if text.startswith("```"):
            text = re.sub(r"^```(?:json)?\s*", "", text)
            text = re.sub(r"\s*```$", "", text)
        data = json.loads(text)
        cat = str(data.get("category") or "").strip()
        if cat not in allowed:
            return None
        conf = str(data.get("confidence", "MEDIUM")).upper()
        if conf not in ("HIGH", "MEDIUM", "LOW", "REVIEW_REQUIRED"):
            conf = "MEDIUM"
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


async def _call_jev_taxonomy(payload: dict) -> str:
    from app.services.llm.llm_provider import complete_with_router

    system = (
        "Pick ONE category/subcategory pair for a bank import row. JSON only: "
        '{"category_id":"Food","subcategory_id":"food_delivery","confidence":"MEDIUM"}. '
        "Use only pairs from allowed_pairs."
    )
    result = await complete_with_router(
        system=system,
        user=json.dumps(payload, separators=(",", ":")),
        task="categorization",
        temperature=0.1,
        max_tokens=128,
    )
    return str(result.get("content") or "")


def classify_taxonomy_with_jev(
    *,
    db: Session,
    user_id: str,
    merchant: str,
    category_type: str,
) -> TaxonomyClassification | None:
    if not jev_category_enabled() or not (settings.GROQ_API_KEY or settings.GEMINI_API_KEY):
        return None
    ctx = build_user_taxonomy_context(db, user_id, category_type=category_type)
    allowed = _allowed_taxonomy_choices(db, user_id, category_type=category_type)
    if not allowed:
        return None
    payload = {
        "category_type": category_type,
        "allowed_pairs": allowed[:120],
        "merchant_fragment": sanitize_sample_cell(merchant),
    }
    try:
        raw = _run_async(_call_jev_taxonomy(payload))
        text = raw.strip()
        if text.startswith("```"):
            text = re.sub(r"^```(?:json)?\s*", "", text)
            text = re.sub(r"\s*```$", "", text)
        data = json.loads(text)
        cat_id = str(data.get("category_id") or "").strip()
        sub_id = str(data.get("subcategory_id") or "").strip()
        match = next(
            (p for p in allowed if p["category_id"] == cat_id and p["subcategory_id"] == sub_id),
            None,
        )
        if not match:
            cat_label = str(data.get("category") or "").strip()
            sub_label = str(data.get("subcategory") or "").strip()
            if category_type == "expense":
                cat_id = resolve_expense_category_key(cat_label)
            else:
                cat_id = resolve_income_main_key(category=cat_label, subcategory=sub_label)
            match = next(
                (p for p in allowed if p["category_id"] == cat_id and p["subcategory"] == sub_label),
                None,
            )
        if not match:
            return None
        conf = str(data.get("confidence", "MEDIUM")).upper()
        if conf not in ("HIGH", "MEDIUM", "LOW", "REVIEW_REQUIRED"):
            conf = "MEDIUM"
        return finalize_taxonomy_pair(
            ctx,
            category_key=match["category_id"],
            subcategory=match["subcategory"],
            classification_source="jev",
            confidence=conf,
            evidence=["jev_taxonomy"],
            requires_review=conf in ("LOW", "REVIEW_REQUIRED"),
        )
    except Exception as exc:
        logger.info("jev taxonomy skipped: %s", type(exc).__name__)
        return None
