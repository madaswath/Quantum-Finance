"""Structured LLM (Jev) fallback for ambiguous column headers — optional, privacy-minimized."""

from __future__ import annotations

import asyncio
import json
import logging
import re
from typing import Any

from app.core.config import settings
from app.services.ingestion.column_semantics import (
    ALL_CLASSIFIABLE_SEMANTICS,
    ColumnMappingEntry,
    ColumnSemantic,
    ConfidenceBand,
)
from app.services.ingestion.privacy_sanitize import sanitize_header_label, sanitize_sample_cell

logger = logging.getLogger("pocketfi.import.jev")


def _run_async(coro):
    """Run async LLM call from sync import pipeline."""
    try:
        asyncio.get_running_loop()
    except RuntimeError:
        return asyncio.run(coro)
    import concurrent.futures

    with concurrent.futures.ThreadPoolExecutor(max_workers=1) as pool:
        return pool.submit(lambda: asyncio.run(coro)).result()

ALLOWED_SEMANTIC_VALUES = sorted(s.value for s in ALL_CLASSIFIABLE_SEMANTICS) + [
    ColumnSemantic.UNKNOWN.value,
    ColumnSemantic.IGNORE.value,
]

_SYSTEM = (
    "You classify spreadsheet column headers for a personal finance import.\n"
    "Respond with JSON only: {\"columns\":[{\"index\":0,\"semantic\":\"DATE\"}, ...]}.\n"
    "Each semantic MUST be one of the allowed values provided.\n"
    "Do not invent semantics. Use UNKNOWN when unsure."
)


def jev_column_mapping_enabled() -> bool:
    return bool(getattr(settings, "IMPORT_JEV_COLUMN_MAPPING_ENABLED", True))


def _parse_jev_response(raw: str, *, indices: list[int]) -> dict[int, ColumnSemantic]:
    text = (raw or "").strip()
    if text.startswith("```"):
        text = re.sub(r"^```(?:json)?\s*", "", text)
        text = re.sub(r"\s*```$", "", text)
    data = json.loads(text)
    cols = data.get("columns") if isinstance(data, dict) else data
    if not isinstance(cols, list):
        raise ValueError("missing columns array")
    out: dict[int, ColumnSemantic] = {}
    for item in cols:
        if not isinstance(item, dict):
            continue
        idx = int(item.get("index", -1))
        if idx not in indices:
            continue
        sem_raw = str(item.get("semantic", "UNKNOWN")).upper()
        if sem_raw not in ALLOWED_SEMANTIC_VALUES:
            sem_raw = "UNKNOWN"
        out[idx] = ColumnSemantic(sem_raw)
    return out


async def _call_jev_async(payload: dict[str, Any]) -> str:
    from app.services.llm.llm_provider import complete_with_router

    user_msg = json.dumps(payload, separators=(",", ":"))
    result = await complete_with_router(
        system=_SYSTEM,
        user=user_msg,
        task="categorization",
        temperature=0.1,
        max_tokens=512,
    )
    return str(result.get("content") or "")


def classify_ambiguous_columns_with_jev(
    *,
    headers: list[str],
    ambiguous_indices: list[int],
    document_type: str,
    sample_rows: list[list[str]] | None = None,
) -> tuple[dict[int, ColumnMappingEntry], bool]:
    """
    Returns mapping entries for ambiguous indices only.
    Second value is False when Jev was skipped or failed (caller keeps deterministic).
    """
    if not ambiguous_indices or not jev_column_mapping_enabled():
        return {}, False
    if not (settings.GROQ_API_KEY or settings.GEMINI_API_KEY):
        return {}, False

    samples: list[list[str]] = []
    if sample_rows:
        for row in sample_rows[:2]:
            samples.append([sanitize_sample_cell(c) for c in row[: min(len(row), len(headers))]])

    columns_payload = []
    for idx in ambiguous_indices:
        if idx < 0 or idx >= len(headers):
            continue
        neighbor = []
        for j in (idx - 1, idx + 1):
            if 0 <= j < len(headers):
                neighbor.append(sanitize_header_label(headers[j]))
        columns_payload.append(
            {
                "index": idx,
                "header": sanitize_header_label(headers[idx]),
                "neighbor_headers": neighbor,
            }
        )
    if not columns_payload:
        return {}, False

    payload = {
        "document_type": document_type,
        "allowed_semantics": ALLOWED_SEMANTIC_VALUES,
        "columns": columns_payload,
        "sample_rows": samples,
    }

    try:
        raw = _run_async(_call_jev_async(payload))
        parsed = _parse_jev_response(raw, indices=ambiguous_indices)
    except Exception as exc:
        logger.info("jev column mapping skipped: %s", type(exc).__name__)
        return {}, False

    entries: dict[int, ColumnMappingEntry] = {}
    for idx, semantic in parsed.items():
        band: ConfidenceBand = "MEDIUM" if semantic != ColumnSemantic.UNKNOWN else "REVIEW_REQUIRED"
        entries[idx] = ColumnMappingEntry(
            index=idx,
            header=headers[idx],
            semantic=semantic,
            source="jev",
            confidence=band,
            requires_review=semantic in (ColumnSemantic.UNKNOWN,),
            evidence=["jev_structured"],
        )
    return entries, True
