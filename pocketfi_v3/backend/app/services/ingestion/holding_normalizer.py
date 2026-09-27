"""Normalize tabular rows into holding candidates using column semantics."""

from __future__ import annotations

from typing import Any

from app.services.ingestion.canonical_models import NormalizedHoldingCandidate
from app.services.ingestion.column_map import column_mapping_to_holding_indices
from app.services.ingestion.column_semantics import ColumnMappingResult
from app.services.ingestion.statement_preview import clean_amount_float


def _cell(row: list[str], idx: int) -> str:
    if idx < 0 or idx >= len(row):
        return ""
    return str(row[idx]).strip()


def normalize_holdings_from_rows(
    *,
    rows: list[list[str]],
    header_idx: int,
    column_mapping: ColumnMappingResult,
    source_sheet: str = "",
    default_asset_class: str = "",
) -> list[NormalizedHoldingCandidate]:
    indices = column_mapping_to_holding_indices(column_mapping)
    data_rows = rows[header_idx + 1 :]
    out: list[NormalizedHoldingCandidate] = []

    for offset, row in enumerate(data_rows, start=header_idx + 2):
        if not row or all(not str(cell).strip() for cell in row):
            continue

        symbol = _cell(row, indices["symbol_idx"])
        isin = _cell(row, indices["isin_idx"])
        name = _cell(row, indices["name_idx"])
        instrument_name = name or symbol or isin
        if not instrument_name:
            continue

        qty_raw = _cell(row, indices["qty_idx"])
        quantity = clean_amount_float(qty_raw) if qty_raw else None
        if quantity is not None and quantity == 0 and not qty_raw:
            quantity = None

        average_cost = None
        avg_raw = _cell(row, indices["avg_cost_idx"])
        if avg_raw:
            average_cost = clean_amount_float(avg_raw)

        current_price = None
        price_raw = _cell(row, indices["price_idx"])
        if price_raw:
            current_price = clean_amount_float(price_raw)

        current_value = None
        value_raw = _cell(row, indices["value_idx"])
        if value_raw:
            current_value = clean_amount_float(value_raw)

        if current_value is None and quantity and current_price:
            current_value = round(quantity * current_price, 2)
        if current_value is None and quantity and average_cost:
            current_value = round(quantity * average_cost, 2)

        asset_class = _cell(row, indices["category_idx"]) or default_asset_class
        broker_hint = _cell(row, indices["account_idx"])

        review_reasons: list[str] = []
        confidence: Any = "HIGH"
        requires_review = False

        if not symbol and not isin:
            review_reasons.append("missing_symbol_and_isin")
            confidence = "MEDIUM"
        if quantity is None and current_value is None:
            review_reasons.append("missing_quantity_and_value")
            requires_review = True
            confidence = "REVIEW_REQUIRED"
        if column_mapping.requires_manual_mapping:
            review_reasons.append("column_map_incomplete")
            requires_review = True
            confidence = "REVIEW_REQUIRED"
        for col in column_mapping.columns:
            if col.requires_review and col.semantic.value in ("QUANTITY", "VALUE", "SYMBOL", "DESCRIPTION"):
                requires_review = True
                if confidence != "REVIEW_REQUIRED":
                    confidence = "LOW"

        out.append(
            NormalizedHoldingCandidate(
                instrument_name=instrument_name,
                symbol=symbol,
                isin=isin,
                quantity=quantity,
                average_cost=average_cost,
                current_price=current_price,
                current_value=current_value,
                asset_class=asset_class,
                broker_account_hint=broker_hint,
                source_sheet=source_sheet,
                row_number=offset,
                requires_review=requires_review,
                confidence=confidence,
                review_reasons=review_reasons,
            )
        )

    return out


def holdings_preview_confidence(
    holdings: list[NormalizedHoldingCandidate],
    column_mapping: ColumnMappingResult,
    sheet_score: float = 0.0,
) -> float:
    if not holdings:
        return 0.0
    review_count = sum(1 for h in holdings if h.requires_review)
    base = max(0.35, min(0.98, sheet_score + 0.25))
    if column_mapping.requires_manual_mapping:
        base *= 0.6
    if review_count:
        base *= max(0.4, 1.0 - (review_count / max(len(holdings), 1)) * 0.5)
    return round(base, 3)
