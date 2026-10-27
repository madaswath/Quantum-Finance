"""Holdings column mapping and normalization."""

from __future__ import annotations

from app.services.ingestion.column_map import resolve_column_mapping
from app.services.ingestion.holding_normalizer import normalize_holdings_from_rows


def test_broker_holdings_headers_map_and_normalize():
    headers = ["Tradingsymbol", "Qty.", "Avg. cost", "LTP", "Cur. val"]
    rows = [
        headers,
        ["RELIANCE", "10", "2200", "2450", "24500"],
        ["INFY", "5", "1500", "1600", "8000"],
    ]
    mapping = resolve_column_mapping(headers=headers, document_type="holdings")
    assert mapping.requires_manual_mapping is False
    holdings = normalize_holdings_from_rows(
        rows=rows,
        header_idx=0,
        column_mapping=mapping,
        source_sheet="Holdings",
    )
    assert len(holdings) == 2
    assert holdings[0].symbol == "RELIANCE"
    assert holdings[0].quantity == 10
    assert holdings[0].current_value == 24500
    assert holdings[0].average_cost == 2200
    assert holdings[0].current_price == 2450


def test_pocketfi_asset_template_headers():
    headers = ["name", "asset_class", "quantity", "unit_price", "current_value", "invested_value"]
    rows = [
        headers,
        ["Reliance Industries", "Stocks & Equity", "10", "2450", "24500", "22000"],
    ]
    mapping = resolve_column_mapping(headers=headers, document_type="holdings")
    holdings = normalize_holdings_from_rows(rows=rows, header_idx=0, column_mapping=mapping)
    assert len(holdings) == 1
    assert "Reliance" in holdings[0].instrument_name
    assert holdings[0].quantity == 10
    assert holdings[0].asset_class == "Stocks & Equity"
