"""Canonical tabular representations for import — no workbook-specific types leak out."""

from __future__ import annotations

from typing import Any, Literal

from pydantic import BaseModel, Field

TabularFormat = Literal["csv", "tsv", "txt", "xlsx"]


class TabularSheet(BaseModel):
    name: str
    rows: list[list[str]] = Field(default_factory=list)
    detected_header_index: int = 0
    candidate_score: float = 0.0
    sheet_kind: Literal["transactions", "holdings", "unknown", "empty"] = "unknown"


class TabularDocument(BaseModel):
    filename: str
    format: TabularFormat
    sheets: list[TabularSheet] = Field(default_factory=list)
    metadata: dict[str, Any] = Field(default_factory=dict)

    def primary_sheet(self) -> TabularSheet | None:
        if not self.sheets:
            return None
        return max(self.sheets, key=lambda s: s.candidate_score)
