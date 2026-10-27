"""Shared taxonomy classification types."""

from __future__ import annotations

from pydantic import BaseModel, Field


class TaxonomyClassification(BaseModel):
    category_id: str
    category: str
    subcategory_id: str
    subcategory: str | None = None
    classification_source: str
    confidence: str = "MEDIUM"
    requires_review: bool = False
    evidence: list[str] = Field(default_factory=list)


def taxonomy_classification_public(result: TaxonomyClassification | None) -> dict | None:
    if not result:
        return None
    return {
        "category_id": result.category_id,
        "category": result.category,
        "subcategory_id": result.subcategory_id,
        "subcategory": result.subcategory,
        "classification_source": result.classification_source,
        "confidence": result.confidence,
        "requires_review": result.requires_review,
        "evidence": result.evidence,
    }
