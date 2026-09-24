"""Optional Jev fallback for import category (controlled vocabulary)."""

from __future__ import annotations

import asyncio
import json
import logging
import re

from app.core.config import settings
from app.services.ingestion.deterministic_category import CategoryAssignment
from app.services.ingestion.privacy_sanitize import sanitize_sample_cell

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
