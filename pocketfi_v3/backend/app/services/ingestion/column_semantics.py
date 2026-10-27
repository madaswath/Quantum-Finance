"""Canonical column semantics for import mapping."""

from __future__ import annotations

from enum import Enum
from typing import Literal

from pydantic import BaseModel, Field

ConfidenceBand = Literal["HIGH", "MEDIUM", "LOW", "REVIEW_REQUIRED"]
MappingSource = Literal[
    "institution_adapter",
    "deterministic",
    "format_template",
    "jev",
    "manual",
    "fallback",
]


class ColumnSemantic(str, Enum):
    DATE = "DATE"
    DESCRIPTION = "DESCRIPTION"
    MERCHANT = "MERCHANT"
    DEBIT = "DEBIT"
    CREDIT = "CREDIT"
    AMOUNT = "AMOUNT"
    DIRECTION = "DIRECTION"
    BALANCE = "BALANCE"
    REFERENCE = "REFERENCE"
    ACCOUNT = "ACCOUNT"
    SYMBOL = "SYMBOL"
    ISIN = "ISIN"
    QUANTITY = "QUANTITY"
    PRICE = "PRICE"
    AVERAGE_COST = "AVERAGE_COST"
    VALUE = "VALUE"
    CATEGORY = "CATEGORY"
    SUBCATEGORY = "SUBCATEGORY"
    IGNORE = "IGNORE"
    UNKNOWN = "UNKNOWN"


ALL_CLASSIFIABLE_SEMANTICS = frozenset(
    s for s in ColumnSemantic if s not in (ColumnSemantic.UNKNOWN, ColumnSemantic.IGNORE)
)

REQUIRED_TRANSACTION_SEMANTICS = frozenset({ColumnSemantic.DATE})


class ColumnMappingEntry(BaseModel):
    index: int
    header: str
    semantic: ColumnSemantic
    source: MappingSource
    confidence: ConfidenceBand
    requires_review: bool = False
    evidence: list[str] = Field(default_factory=list)


class ColumnMappingResult(BaseModel):
    columns: list[ColumnMappingEntry] = Field(default_factory=list)
    requires_manual_mapping: bool = False
    jev_used: bool = False
    format_template_used: bool = False
    institution: str | None = None
    document_type: str = "bank_transactions"

    def index_for(self, semantic: ColumnSemantic) -> int:
        for col in self.columns:
            if col.semantic == semantic:
                return col.index
        return -1
