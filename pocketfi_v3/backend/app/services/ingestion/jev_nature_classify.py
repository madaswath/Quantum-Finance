"""Optional Jev/LLM fallback for transaction nature (controlled enum only)."""

from __future__ import annotations

import json
import logging
from app.core.config import settings
from app.services.ingestion.jev_client import jev_choice_answer, jev_confidence_to_band, jev_configured, jev_systemone_sync
from app.services.ingestion.jev_import_session import get_jev_import_session
from app.services.ingestion.privacy_sanitize import sanitize_sample_cell
from app.services.ingestion.transaction_nature import (
    JEV_NATURE_CHOICES,
    NatureClassification,
    TransactionNature,
)

logger = logging.getLogger("pocketfi.import.jev_nature")


def jev_nature_enabled() -> bool:
    return bool(getattr(settings, "IMPORT_JEV_NATURE_ENABLED", True))


def _nature_criteria() -> dict[str, str]:
    return {n: f"Transaction nature: {n}" for n in JEV_NATURE_CHOICES}


def classify_nature_with_jev(
    *,
    narration: str,
    is_credit: bool | None,
    document_type: str = "bank_transactions",
) -> NatureClassification | None:
    if not jev_nature_enabled() or not jev_configured():
        return None

    fragment = sanitize_sample_cell(narration)
    cache_key = (fragment, is_credit, document_type)
    session = get_jev_import_session()
    if session is not None and cache_key in session.nature_cache:
        return session.nature_cache[cache_key]

    payload = {
        "document_type": document_type,
        "allowed_natures": JEV_NATURE_CHOICES,
        "direction": "credit" if is_credit else "debit" if is_credit is False else "unknown",
        "narration_fragment": fragment,
    }
    questions = {
        "nature": {
            "type": "choice",
            "instructions": "Classify the bank/credit-card row nature from the narration and direction.",
            "criteria": _nature_criteria(),
        }
    }
    try:
        response = jev_systemone_sync(state=json.dumps(payload, separators=(",", ":")), questions=questions)
        if not response:
            if session is not None:
                session.nature_cache[cache_key] = None
            return None
        choice, jev_conf = jev_choice_answer(response, "nature")
        nature_raw = str(choice or "UNKNOWN").upper()
        if nature_raw not in JEV_NATURE_CHOICES:
            nature_raw = "UNKNOWN"
        conf = jev_confidence_to_band(jev_conf)
        nature = TransactionNature(nature_raw)
        result = NatureClassification(
            nature=nature,
            confidence=conf,  # type: ignore[arg-type]
            evidence=["jev_nature"],
            requires_review=nature == TransactionNature.UNKNOWN or conf == "REVIEW_REQUIRED",
            source="jev",
        )
        if session is not None:
            session.nature_cache[cache_key] = result
        return result
    except Exception as exc:
        logger.info("jev nature skipped: %s", type(exc).__name__)
        if session is not None:
            session.nature_cache[cache_key] = None
        return None
