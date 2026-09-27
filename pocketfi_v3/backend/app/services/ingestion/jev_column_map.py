"""Structured LLM (Jev) fallback for ambiguous column headers — optional, privacy-minimized."""

from __future__ import annotations

import json
import logging
from typing import Any

from app.core.config import settings
from app.services.ingestion.jev_client import (
    jev_choice_answer,
    jev_confidence_to_band,
    jev_configured,
    jev_systemone_sync,
)
from app.services.ingestion.column_semantics import (
    ALL_CLASSIFIABLE_SEMANTICS,
    ColumnMappingEntry,
    ColumnSemantic,
    ConfidenceBand,
)
from app.services.ingestion.privacy_sanitize import sanitize_header_label, sanitize_sample_cell

logger = logging.getLogger("pocketfi.import.jev")


ALLOWED_SEMANTIC_VALUES = sorted(s.value for s in ALL_CLASSIFIABLE_SEMANTICS) + [
    ColumnSemantic.UNKNOWN.value,
    ColumnSemantic.IGNORE.value,
]

def _semantic_criteria() -> dict[str, str]:
    return {sem: f"PocketFi import column role: {sem}" for sem in ALLOWED_SEMANTIC_VALUES}


def jev_column_mapping_enabled() -> bool:
    return bool(getattr(settings, "IMPORT_JEV_COLUMN_MAPPING_ENABLED", True))


def _parse_jev_response(response: dict[str, Any], *, indices: list[int]) -> dict[int, tuple[ColumnSemantic, str]]:
    out: dict[int, tuple[ColumnSemantic, str]] = {}
    for idx in indices:
        qid = f"col_{idx}"
        choice, conf = jev_choice_answer(response, qid)
        sem_raw = str(choice or "UNKNOWN").upper()
        if sem_raw not in ALLOWED_SEMANTIC_VALUES:
            sem_raw = "UNKNOWN"
        band = jev_confidence_to_band(conf)
        out[idx] = (ColumnSemantic(sem_raw), band)
    return out


def classify_ambiguous_columns_with_jev(
    *,
    headers: list[str],
    ambiguous_indices: list[int],
    document_type: str,
    sample_rows: list[list[str]] | None = None,
    import_schema: dict | None = None,
) -> tuple[dict[int, ColumnMappingEntry], bool]:
    """
    Returns mapping entries for ambiguous indices only.
    Second value is False when Jev was skipped or failed (caller keeps deterministic).
    """
    if not ambiguous_indices or not jev_column_mapping_enabled():
        return {}, False
    if not jev_configured():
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
    if import_schema:
        payload["pocketfi_import_schema"] = {
            "required_rules": import_schema.get("required_rules"),
            "pocketfi_fields": import_schema.get("pocketfi_fields"),
            "existing_accounts": (import_schema.get("existing_accounts") or [])[:25],
            "existing_assets": (import_schema.get("existing_assets") or [])[:25],
            "existing_liabilities": (import_schema.get("existing_liabilities") or [])[:25],
        }

    criteria = _semantic_criteria()
    questions: dict[str, Any] = {}
    for col in columns_payload:
        idx = int(col["index"])
        header = str(col.get("header") or "")
        neighbors = col.get("neighbor_headers") or []
        questions[f"col_{idx}"] = {
            "type": "choice",
            "instructions": (
                f"Pick the PocketFi column semantic for spreadsheet column index {idx}, "
                f"header '{header}', neighbors {neighbors}."
            ),
            "criteria": criteria,
        }

    try:
        response = jev_systemone_sync(state=json.dumps(payload, separators=(",", ":")), questions=questions)
        if not response:
            return {}, False
        parsed = _parse_jev_response(response, indices=ambiguous_indices)
    except Exception as exc:
        logger.info("jev column mapping skipped: %s", type(exc).__name__)
        return {}, False

    entries: dict[int, ColumnMappingEntry] = {}
    for idx, (semantic, band) in parsed.items():
        conf_band: ConfidenceBand = band  # type: ignore[assignment]
        if semantic == ColumnSemantic.UNKNOWN:
            conf_band = "REVIEW_REQUIRED"
        entries[idx] = ColumnMappingEntry(
            index=idx,
            header=headers[idx],
            semantic=semantic,
            source="jev",
            confidence=conf_band,
            requires_review=semantic in (ColumnSemantic.UNKNOWN,) or conf_band == "REVIEW_REQUIRED",
            evidence=["jev_systemone"],
        )
    return entries, True
