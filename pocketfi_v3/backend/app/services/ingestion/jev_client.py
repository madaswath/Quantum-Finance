"""Import-only Jev (TypeSafe) — no Arthur router, no Groq chat API."""

from __future__ import annotations

import asyncio
import concurrent.futures
import logging
import re
from typing import Any

import httpx

from app.core.config import settings
from app.services.ingestion.jev_import_session import jev_budget_allows_http, jev_record_http_call

logger = logging.getLogger("pocketfi.import.jev_client")

DEFAULT_JEV_API_URL = "https://jevtypesafeai.com/api/v1/decide"


def jev_api_url() -> str:
    raw = (getattr(settings, "JEV_API_URL", "") or DEFAULT_JEV_API_URL).strip()
    return raw.rstrip("/")


def jev_model_id() -> str:
    return (getattr(settings, "JEV_MODEL", "") or "jev-latest").strip() or "jev-latest"


def jev_api_key() -> str:
    return (getattr(settings, "JEV_API_KEY", "") or "").strip()


def jev_configured() -> bool:
    return bool(jev_api_key())


def jev_confidence_threshold_high() -> float:
    raw = getattr(settings, "JEV_CONFIDENCE_HIGH", 0.85)
    try:
        return float(raw)
    except (TypeError, ValueError):
        return 0.85


def jev_confidence_threshold_medium() -> float:
    raw = getattr(settings, "JEV_CONFIDENCE_MEDIUM", 0.65)
    try:
        return float(raw)
    except (TypeError, ValueError):
        return 0.65


def jev_confidence_to_band(confidence: float | None) -> str:
    if confidence is None:
        return "REVIEW_REQUIRED"
    if confidence >= jev_confidence_threshold_high():
        return "HIGH"
    if confidence >= jev_confidence_threshold_medium():
        return "MEDIUM"
    return "REVIEW_REQUIRED"


def _sanitize_error_message(raw: str, *, max_len: int = 200) -> str:
    text = re.sub(r"\s+", " ", (raw or "").strip())
    if len(text) > max_len:
        return text[: max_len - 3] + "..."
    return text


def run_jev_async(coro):
    try:
        asyncio.get_running_loop()
    except RuntimeError:
        return asyncio.run(coro)
    with concurrent.futures.ThreadPoolExecutor(max_workers=1) as pool:
        return pool.submit(lambda: asyncio.run(coro)).result()


async def jev_systemone(
    *,
    state: str,
    questions: dict[str, Any],
) -> dict[str, Any] | None:
    """Call Jev System One; returns parsed JSON body or None on skip/failure."""
    api_key = jev_api_key()
    if not api_key or not questions:
        return None
    if not jev_budget_allows_http():
        return None
    if not jev_record_http_call():
        return None

    headers = {"Authorization": f"Bearer {api_key}", "Content-Type": "application/json"}
    body: dict[str, Any] = {
        "state": state,
        "questions": questions,
    }

    async with httpx.AsyncClient(timeout=60.0) as client:
        res = await client.post(jev_api_url(), headers=headers, json=body)
        if res.status_code != 200:
            logger.info("jev systemone http %s: %s", res.status_code, _sanitize_error_message(res.text))
            return None
        data = res.json()
        if not isinstance(data, dict):
            return None
        return data


def jev_systemone_sync(**kwargs: Any) -> dict[str, Any] | None:
    return run_jev_async(jev_systemone(**kwargs))


def jev_choice_answer(
    response: dict[str, Any] | None,
    question_id: str,
) -> tuple[str | None, float | None]:
    if not response:
        return None, None
    answers = response.get("answers")
    if not isinstance(answers, dict):
        return None, None
    item = answers.get(question_id)
    if not isinstance(item, dict) or item.get("type") != "choice":
        return None, None
    choice = item.get("choice")
    choice_str = str(choice).strip() if choice is not None else None
    conf_raw = item.get("confidence")
    try:
        conf = float(conf_raw) if conf_raw is not None else None
    except (TypeError, ValueError):
        conf = None
    return choice_str or None, conf


def jev_noul_answer(response: dict[str, Any] | None, question_id: str) -> float | None:
    if not response:
        return None
    answers = response.get("answers")
    if not isinstance(answers, dict):
        return None
    item = answers.get(question_id)
    if not isinstance(item, dict) or item.get("type") != "noul":
        return None
    try:
        return float(item.get("noul"))
    except (TypeError, ValueError):
        return None
