"""Deterministic expense/income category labels for import rows."""

from __future__ import annotations

from pydantic import BaseModel, Field

from app.services.ingestion.column_semantics import ConfidenceBand
from app.services.parser_service import infer_category_from_text

CategorySource = str  # statement_column | user_rule | deterministic | jev | legacy


class CategoryAssignment(BaseModel):
    category: str
    subcategory: str | None = None
    confidence: ConfidenceBand = "MEDIUM"
    source: CategorySource = "deterministic"
    evidence: list[str] = Field(default_factory=list)
    requires_review: bool = False


def assign_category_deterministic(
    *,
    text: str,
    tx_type: str,
) -> CategoryAssignment:
    cat = infer_category_from_text(text, tx_type=tx_type)
    confidence: ConfidenceBand = "HIGH" if cat not in ("Miscellaneous", "Other Income") else "LOW"
    return CategoryAssignment(
        category=cat,
        confidence=confidence,
        source="deterministic",
        evidence=["keyword_taxonomy"],
        requires_review=confidence == "LOW",
    )
