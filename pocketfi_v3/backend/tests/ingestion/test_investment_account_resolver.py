"""Investment account resolution for holdings preview."""

from __future__ import annotations

from types import SimpleNamespace
from unittest.mock import MagicMock

from app.services.ingestion.investment_account_resolver import resolve_investment_account


def test_exact_match_broker_account():
    db = MagicMock()
    acct = SimpleNamespace(
        id="aaa-bbb",
        user_id="user-1",
        name="Zerodha",
        type="broker",
        is_active=True,
    )
    db.query.return_value.filter.return_value.order_by.return_value.all.return_value = [acct]

    out = resolve_investment_account(
        db,
        "user-1",
        institution="Zerodha",
        filename="zerodha_holdings.csv",
        institution_hints=[],
        source_sheet="Holdings",
        broker_account_hints=[],
    )
    assert out["account_resolution"]["status"] == "EXACT_MATCH"
    assert out["account_resolution"]["matched_account_id"] == "aaa-bbb"
    assert out["accounts"][0]["allow_create"] is False


def test_no_match_allows_create():
    db = MagicMock()
    db.query.return_value.filter.return_value.order_by.return_value.all.return_value = []

    out = resolve_investment_account(
        db,
        "user-1",
        institution="Groww",
        filename="holdings.csv",
        institution_hints=[],
        source_sheet="Sheet1",
        broker_account_hints=[],
    )
    assert out["account_resolution"]["status"] == "NO_MATCH"
    assert out["accounts"][0]["allow_create"] is True
