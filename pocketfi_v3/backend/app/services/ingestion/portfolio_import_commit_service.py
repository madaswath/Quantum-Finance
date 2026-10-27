"""Canonical holdings import commit — account-scoped, idempotent, no snapshot deletes."""

from __future__ import annotations

import hashlib
import json
import logging
import uuid
from datetime import date
from typing import Any

from sqlalchemy.orm import Session

from app.api.v1.accounts import sync_asset_to_account
from app.models.finance import Account, Asset
from app.models.import_intelligence import PortfolioImportCommit
from app.services.domain_event_service import emit_domain_event
from app.services.ingestion.import_commit_validation import ensure_account_owned
from app.services.ingestion.instrument_identity import (
    assets_for_account,
    classify_holding_action,
    display_name_for_holding,
    match_holding_to_asset,
    norm_isin,
    norm_symbol,
)
from app.services.ingestion.transfer_persistence import user_import_lock
from app.services.ledger_audit_service import log_audit_event
from app.services.portfolio_aggregation_service import normalize_portfolio_name

logger = logging.getLogger(__name__)


class PortfolioImportCommitError(Exception):
    def __init__(self, code: str, message: str):
        self.code = code
        self.message = message
        super().__init__(message)


def import_fingerprint(*, user_id: str, account_id: str, holdings: list[dict[str, Any]]) -> str:
    parts: list[str] = []
    for row in holdings:
        key = (
            f"{norm_isin(str(row.get('isin') or ''))}|"
            f"{norm_symbol(str(row.get('symbol') or ''))}|"
            f"{row.get('row_number')}|"
            f"{row.get('quantity')}|"
            f"{row.get('current_value')}"
        )
        parts.append(key)
    parts.sort()
    payload = f"{user_id}|{account_id}|" + "|".join(parts)
    return hashlib.sha256(payload.encode()).hexdigest()


def _find_name_conflict_in_account(
    db: Session,
    user_id: str,
    account_id: uuid.UUID,
    name: str,
    *,
    exclude_asset_id: uuid.UUID | None = None,
) -> Asset | None:
    key = normalize_portfolio_name(name)
    for asset in assets_for_account(db, user_id, account_id):
        if exclude_asset_id and asset.id == exclude_asset_id:
            continue
        if normalize_portfolio_name(asset.name) == key:
            return asset
    return None


def _apply_row_to_asset(asset: Asset, row: dict[str, Any]) -> None:
    qty = row.get("quantity")
    val = row.get("current_value")
    avg = row.get("average_cost")
    if qty is not None:
        asset.units = float(qty)
    if val is not None:
        asset.current_value = float(val)
        asset.value_recorded_on = date.today()
    if avg is not None and qty is not None:
        asset.invested_value = float(avg) * float(qty)
    elif avg is not None:
        asset.invested_value = float(avg)
    if row.get("asset_class"):
        asset.asset_class = str(row["asset_class"])
    isin = norm_isin(str(row.get("isin") or ""))
    sym = norm_symbol(str(row.get("symbol") or ""))
    if isin:
        asset.isin = isin
    if sym:
        asset.symbol = sym.upper() if len(sym) <= 12 else sym


def commit_portfolio_holdings_import(
    db: Session,
    user_id: str,
    *,
    account_id: str,
    account_confirmed: bool,
    holdings: list[dict[str, Any]],
    idempotency_key: str,
    skip_row_numbers: set[int] | None = None,
    source: str = "holdings_import",
) -> dict[str, Any]:
    if not account_confirmed:
        raise PortfolioImportCommitError("account_not_confirmed", "Investment account must be confirmed before import.")

    if not idempotency_key or len(idempotency_key) < 8:
        raise PortfolioImportCommitError("invalid_idempotency_key", "idempotency_key is required.")

    try:
        acc_uuid = uuid.UUID(str(account_id))
    except ValueError as exc:
        raise PortfolioImportCommitError("invalid_account", "Invalid account_id") from exc

    account = ensure_account_owned(db, user_id, acc_uuid)
    if not account:
        raise PortfolioImportCommitError("account_ownership", "Account not found or not owned by user.")

    fingerprint = import_fingerprint(user_id=user_id, account_id=str(acc_uuid), holdings=holdings)
    cached = (
        db.query(PortfolioImportCommit)
        .filter(
            PortfolioImportCommit.user_id == user_id,
            PortfolioImportCommit.idempotency_key == idempotency_key,
        )
        .first()
    )
    if cached:
        return json.loads(cached.result_json)

    skip_rows = skip_row_numbers or set()
    user_import_lock(db, user_id)

    scoped_assets = assets_for_account(db, user_id, acc_uuid)
    stats = {
        "created": 0,
        "updated": 0,
        "unchanged": 0,
        "skipped": 0,
        "failed": 0,
        "review_rejected": 0,
    }
    row_errors: list[dict[str, Any]] = []

    for row in holdings:
        row_no = int(row.get("row_number") or 0)
        if row_no in skip_rows:
            stats["skipped"] += 1
            continue

        client_action = str(row.get("import_action") or "").upper()
        if client_action == "SKIP":
            stats["skipped"] += 1
            continue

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

        if action == "REVIEW":
            stats["review_rejected"] += 1
            row_errors.append(
                {
                    "row_number": row_no,
                    "code": "review_required",
                    "message": "Row requires review — skip explicitly or fix mapping before commit.",
                }
            )
            continue

        try:
            if action == "UNCHANGED":
                stats["unchanged"] += 1
                continue

            if action == "CREATE":
                name = display_name_for_holding(row)
                if _find_name_conflict_in_account(db, user_id, acc_uuid, name):
                    name = f"{name} ({norm_isin(str(row.get('isin') or ''))[:6] or row_no})"

                new_asset = Asset(
                    user_id=user_id,
                    name=name,
                    asset_class=str(row.get("asset_class") or "Equity"),
                    current_value=float(row.get("current_value") or 0),
                    invested_value=float(row.get("average_cost") or 0) * float(row.get("quantity") or 1)
                    if row.get("average_cost") is not None
                    else float(row.get("current_value") or 0),
                    held_in_account_id=acc_uuid,
                    units=row.get("quantity"),
                    currency=str(row.get("currency") or "INR"),
                    isin=norm_isin(str(row.get("isin") or "")) or None,
                    symbol=(str(row.get("symbol") or "").strip().upper() or None),
                )
                db.add(new_asset)
                db.flush()
                scoped_assets.append(new_asset)
                stats["created"] += 1
                log_audit_event(
                    db,
                    user_id,
                    entity_type="asset",
                    action="create",
                    entity_id=new_asset.id,
                    source=source,
                    payload={"import_action": "CREATE", "account_id": str(acc_uuid), "row_number": row_no},
                )
                emit_domain_event(
                    db,
                    event_type="PortfolioHoldingImported",
                    user_id=user_id,
                    payload={"asset_id": str(new_asset.id), "action": "CREATE", "account_id": str(acc_uuid)},
                )
                sync_asset_to_account(db, user_id, new_asset)
                continue

            if action == "UPDATE" and asset:
                before = float(asset.current_value or 0)
                _apply_row_to_asset(asset, row)
                stats["updated"] += 1
                log_audit_event(
                    db,
                    user_id,
                    entity_type="asset",
                    action="update",
                    entity_id=asset.id,
                    source=source,
                    payload={
                        "import_action": "UPDATE",
                        "account_id": str(acc_uuid),
                        "row_number": row_no,
                        "previous_value": before,
                        "new_value": float(asset.current_value or 0),
                    },
                )
                emit_domain_event(
                    db,
                    event_type="PortfolioHoldingImported",
                    user_id=user_id,
                    payload={"asset_id": str(asset.id), "action": "UPDATE", "account_id": str(acc_uuid)},
                )
                sync_asset_to_account(db, user_id, asset)
                continue

            stats["failed"] += 1
            row_errors.append({"row_number": row_no, "code": "unexpected_action", "message": f"Unhandled action {action}"})
        except Exception as exc:
            stats["failed"] += 1
            row_errors.append({"row_number": row_no, "code": "commit_failed", "message": str(exc)[:200]})

    db.flush()
    cleanup_status = "completed" if stats["failed"] == 0 and stats["review_rejected"] == 0 else "partial"
    result = {
        "status": cleanup_status,
        "account_id": str(acc_uuid),
        "import_fingerprint": fingerprint,
        "stats": stats,
        "row_errors": row_errors,
        "commit_enabled": True,
    }

    db.add(
        PortfolioImportCommit(
            user_id=user_id,
            idempotency_key=idempotency_key,
            account_id=acc_uuid,
            import_fingerprint=fingerprint,
            status=cleanup_status,
            result_json=json.dumps(result, default=str),
        )
    )
    db.commit()
    result["holdings_saved"] = int(stats["created"]) + int(stats["updated"])
    try:
        from app.services.snapshot_service import record_net_worth_snapshot
        from app.services.user_financial_metrics import load_user_financial_inputs

        record_net_worth_snapshot(db, user_id)
        inputs = load_user_financial_inputs(db, user_id)
        result["net_worth"] = float(inputs["net_worth"])
    except Exception:
        logger.exception("Holdings import saved, net worth line skipped")
    return result
