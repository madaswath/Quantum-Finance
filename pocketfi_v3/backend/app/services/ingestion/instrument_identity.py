"""Instrument identity matching scoped to user + investment account."""

from __future__ import annotations

import re
import uuid
from typing import Literal

from sqlalchemy.orm import Session

from app.models.finance import Asset

MatchReason = Literal["isin", "symbol", "name_exact", "name_fuzzy", "name_ambiguous", "no_match"]
ImportAction = Literal["CREATE", "UPDATE", "UNCHANGED", "REVIEW", "SKIP", "ERROR"]


def norm_symbol(value: str) -> str:
    return re.sub(r"[^a-z0-9]", "", (value or "").lower())


def norm_name(value: str) -> str:
    return re.sub(r"\s+", " ", (value or "").strip().lower())


def norm_isin(value: str) -> str:
    return (value or "").strip().upper()


def assets_for_account(db: Session, user_id: str, account_id: uuid.UUID) -> list[Asset]:
    return (
        db.query(Asset)
        .filter(Asset.user_id == user_id, Asset.held_in_account_id == account_id)
        .order_by(Asset.name.asc())
        .all()
    )


def match_holding_to_asset(
    assets: list[Asset],
    *,
    isin: str,
    symbol: str,
    instrument_name: str,
) -> tuple[Asset | None, MatchReason]:
    isin_norm = norm_isin(isin)
    sym_norm = norm_symbol(symbol)
    name_norm = norm_name(instrument_name)

    if isin_norm:
        hits = [a for a in assets if norm_isin(getattr(a, "isin", None) or "") == isin_norm]
        if len(hits) == 1:
            return hits[0], "isin"
        if len(hits) > 1:
            return None, "name_ambiguous"

    if sym_norm:
        hits = [a for a in assets if norm_symbol(getattr(a, "symbol", None) or a.name or "") == sym_norm]
        if len(hits) == 1:
            return hits[0], "symbol"
        if len(hits) > 1:
            return None, "name_ambiguous"

    if name_norm:
        exact = [a for a in assets if norm_name(a.name or "") == name_norm]
        if len(exact) == 1:
            return exact[0], "name_exact"
        if len(exact) > 1:
            return None, "name_ambiguous"
        partial = [a for a in assets if name_norm in norm_name(a.name or "") or norm_name(a.name or "") in name_norm]
        if len(partial) == 1:
            return partial[0], "name_fuzzy"

    return None, "no_match"


def values_materially_unchanged(asset: Asset, row: dict, *, tol: float = 0.01) -> bool:
    qty = row.get("quantity")
    val = row.get("current_value")
    asset_units = float(asset.units or 0) if asset.units is not None else None
    asset_val = float(asset.current_value or 0)
    invested = row.get("average_cost")
    asset_invested = float(asset.invested_value or 0)

    if qty is not None and asset_units is not None:
        if abs(asset_units - float(qty)) > tol:
            return False
    if val is not None:
        if abs(asset_val - float(val)) > max(tol, abs(asset_val) * 0.001):
            return False
    if invested is not None and asset_invested > 0:
        qty_f = float(qty or asset_units or 0)
        implied = float(invested) * qty_f if qty_f else float(invested)
        if abs(asset_invested - implied) > max(tol, abs(asset_invested) * 0.01):
            return False
    return True


def classify_holding_action(
    asset: Asset | None,
    row: dict,
    *,
    match_reason: MatchReason,
    row_requires_review: bool,
) -> ImportAction:
    if row_requires_review or match_reason == "name_ambiguous":
        return "REVIEW"
    if asset is None:
        return "CREATE"
    if values_materially_unchanged(asset, row):
        return "UNCHANGED"
    return "UPDATE"


def display_name_for_holding(row: dict) -> str:
    symbol = (row.get("symbol") or "").strip()
    name = (row.get("instrument_name") or "").strip()
    if symbol:
        return symbol.upper()
    return name or "Holding"
