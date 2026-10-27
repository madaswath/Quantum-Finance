"""Structured intelligence items — separate facts from interpretations."""

from __future__ import annotations

from datetime import datetime, timezone
from typing import Any, Literal

SourceKind = Literal["fact", "derived", "heuristic", "data_quality"]
Severity = Literal["info", "warning", "critical", "success"]


def intelligence_item(
    *,
    item_type: str,
    title: str,
    summary: str,
    source: SourceKind = "derived",
    severity: Severity = "info",
    calculation: str | None = None,
    evidence: list[dict[str, Any]] | None = None,
    confidence: float = 0.85,
    payload: dict[str, Any] | None = None,
) -> dict[str, Any]:
    return {
        "type": item_type,
        "title": title,
        "summary": summary,
        "severity": severity,
        "source": source,
        "calculation": calculation,
        "evidence": evidence or [],
        "confidence": round(max(0.0, min(1.0, confidence)), 2),
        "generated_at": datetime.now(timezone.utc).isoformat(),
        **(payload or {}),
    }
