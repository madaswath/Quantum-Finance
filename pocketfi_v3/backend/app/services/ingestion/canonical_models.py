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


class NormalizedHoldingCandidate(BaseModel):
    """Canonical holding row from broker/MF/asset exports (preview only until portfolio commit)."""

    instrument_name: str = ""
    symbol: str = ""
    isin: str = ""
    quantity: float | None = None
    average_cost: float | None = None
    current_price: float | None = None
    current_value: float | None = None
    asset_class: str = ""
    currency: str = "INR"
    broker_account_hint: str = ""
    source_sheet: str = ""
    row_number: int = 0
    requires_review: bool = False
    confidence: Literal["HIGH", "MEDIUM", "LOW", "REVIEW_REQUIRED"] = "MEDIUM"
    review_reasons: list[str] = Field(default_factory=list)

    def public_dict(self) -> dict[str, Any]:
        return self.model_dump()
