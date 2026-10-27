"""Preview-only instrument identity and import action classification (no writes)."""

from __future__ import annotations

from typing import Any

from sqlalchemy.orm import Session

from app.services.ingestion.instrument_identity import (
    assets_for_account,
    classify_holding_action,
    match_holding_to_asset,
)


def classify_holdings_import_actions(
    db: Session,
    user_id: str,
    holdings: list[dict[str, Any]],
    *,
    matched_account_id: str | None,
) -> list[dict[str, Any]]:
    import uuid

    account_uuid = None
    scoped_assets: list = []
    if matched_account_id:
        try:
            account_uuid = uuid.UUID(str(matched_account_id))
            scoped_assets = assets_for_account(db, user_id, account_uuid)
        except ValueError:
            pass

    enriched: list[dict[str, Any]] = []
    for row in holdings:
        out = dict(row)
        asset, reason = match_holding_to_asset(
            scoped_assets,
            isin=str(row.get("isin") or ""),
            symbol=str(row.get("symbol") or ""),
            instrument_name=str(row.get("instrument_name") or ""),
        )
        action = classify_holding_action(
            asset,
            row,
            match_reason=reason,
            row_requires_review=bool(row.get("requires_review")),
        )
        out["import_action"] = action
        out["import_action_reason"] = reason
        out["matched_asset_id"] = str(asset.id) if asset else None
        enriched.append(out)

    return enriched


def holdings_action_counts(holdings: list[dict[str, Any]]) -> dict[str, int]:
    keys = ("CREATE", "UPDATE", "UNCHANGED", "REVIEW", "SKIP", "ERROR")
    counts = {k: 0 for k in keys}
    for row in holdings:
        action = str(row.get("import_action") or "REVIEW").upper()
        if action in counts:
            counts[action] += 1
    return counts
