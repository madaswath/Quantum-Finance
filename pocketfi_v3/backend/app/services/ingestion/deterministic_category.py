"""Deterministic expense/income category labels for import rows."""

from __future__ import annotations

from pydantic import BaseModel, Field

from app.services.ingestion.column_semantics import ConfidenceBand
from app.services.ingestion.narration_lexicon import match_narration
from app.services.ingestion.pocketfi_taxonomy import expense_category_label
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
    kind = "income" if tx_type == "income" else "expense"
    hit = match_narration(text, category_type=kind)
    if kind == "income":
        cat = hit[1] if hit else infer_category_from_text(text, tx_type=tx_type)
        sub = hit[1] if hit else None
    else:
        cat = expense_category_label(hit[0]) if hit else "Other"
        sub = hit[1] if hit else "Other"
    confidence: ConfidenceBand = "HIGH" if cat not in ("Other", "Miscellaneous", "Other Income") else "LOW"
    return CategoryAssignment(
        category=cat,
        subcategory=sub,
        confidence=confidence,
        source="deterministic",
        evidence=["keyword_lexicon" if hit else "no_phrase_match"],
        requires_review=confidence == "LOW",
    )
