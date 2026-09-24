"""Optional Jev/LLM fallback for transaction nature (controlled enum only)."""

from __future__ import annotations

import asyncio
import json
import logging
import re

from app.core.config import settings
from app.services.ingestion.privacy_sanitize import sanitize_sample_cell
from app.services.ingestion.transaction_nature import (
    JEV_NATURE_CHOICES,
    NatureClassification,
    TransactionNature,
)

logger = logging.getLogger("pocketfi.import.jev_nature")


def jev_nature_enabled() -> bool:
    return bool(getattr(settings, "IMPORT_JEV_NATURE_ENABLED", True))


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
        "Classify bank transaction nature. JSON only: "
        '{"nature":"EXPENSE","confidence":"MEDIUM"}. '
        "nature must be one of the allowed values."
    )
    result = await complete_with_router(
        system=system,
        user=json.dumps(payload, separators=(",", ":")),
        task="categorization",
        temperature=0.1,
        max_tokens=128,
    )
    return str(result.get("content") or "")


def classify_nature_with_jev(
    *,
    narration: str,
    is_credit: bool | None,
    document_type: str = "bank_transactions",
) -> NatureClassification | None:
    if not jev_nature_enabled() or not (settings.GROQ_API_KEY or settings.GEMINI_API_KEY):
        return None
    payload = {
        "document_type": document_type,
        "allowed_natures": JEV_NATURE_CHOICES,
        "direction": "credit" if is_credit else "debit" if is_credit is False else "unknown",
        "narration_fragment": sanitize_sample_cell(narration),
    }
    try:
        raw = _run_async(_call_jev(payload))
        text = raw.strip()
        if text.startswith("```"):
            text = re.sub(r"^```(?:json)?\s*", "", text)
            text = re.sub(r"\s*```$", "", text)
        data = json.loads(text)
        nature_raw = str(data.get("nature", "UNKNOWN")).upper()
        if nature_raw not in JEV_NATURE_CHOICES:
            nature_raw = "UNKNOWN"
        conf = str(data.get("confidence", "MEDIUM")).upper()
        if conf not in ("HIGH", "MEDIUM", "LOW", "REVIEW_REQUIRED"):
            conf = "MEDIUM"
        nature = TransactionNature(nature_raw)
        return NatureClassification(
            nature=nature,
            confidence=conf,  # type: ignore[arg-type]
            evidence=["jev_nature"],
            requires_review=nature == TransactionNature.UNKNOWN or conf == "REVIEW_REQUIRED",
            source="jev",
        )
    except Exception as exc:
        logger.info("jev nature skipped: %s", type(exc).__name__)
        return None
