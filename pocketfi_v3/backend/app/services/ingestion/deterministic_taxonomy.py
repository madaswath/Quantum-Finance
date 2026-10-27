"""Keyword narration rules → taxonomy category/subcategory."""

from __future__ import annotations

from app.services.ingestion.narration_lexicon import match_narration


def deterministic_taxonomy_pair(*, text: str, category_type: str) -> tuple[str, str] | None:
    return match_narration(text, category_type=category_type)
