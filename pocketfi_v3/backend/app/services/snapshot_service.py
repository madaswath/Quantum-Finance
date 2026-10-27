"""Net worth snapshot recording for history charts."""

from __future__ import annotations

from datetime import date
from typing import Any

from sqlalchemy.orm import Session

from app.core.redis import cache_key, redis_set_nx
from app.models.finance import NetWorthSnapshot
from app.services.user_financial_metrics import load_user_financial_inputs


def record_net_worth_snapshot(db: Session, user_id: str) -> NetWorthSnapshot | None:
    """Upsert one snapshot row per user per calendar day."""
    inputs = load_user_financial_inputs(db, user_id)
    today = date.today()
    lock_key = cache_key("lock", "snapshot", user_id, today.strftime("%Y-%m"))
    if not redis_set_nx(lock_key, "1", ttl_seconds=45):
        existing = (
            db.query(NetWorthSnapshot)
            .filter(NetWorthSnapshot.user_id == user_id, NetWorthSnapshot.snapshot_date == today)
            .first()
        )
        return existing

    existing = (
        db.query(NetWorthSnapshot)
        .filter(NetWorthSnapshot.user_id == user_id, NetWorthSnapshot.snapshot_date == today)
        .first()
    )

    if existing:
        if (
            float(existing.total_assets or 0) == float(inputs["total_assets"])
            and float(existing.total_liabilities or 0) == float(inputs["total_liabilities"])
            and float(existing.net_worth or 0) == float(inputs["net_worth"])
        ):
            return existing
        existing.total_assets = inputs["total_assets"]
        existing.total_liabilities = inputs["total_liabilities"]
        existing.net_worth = inputs["net_worth"]
        db.commit()
        db.refresh(existing)
        return existing

    row = NetWorthSnapshot(
        user_id=user_id,
        snapshot_date=today,
        total_assets=inputs["total_assets"],
        total_liabilities=inputs["total_liabilities"],
        net_worth=inputs["net_worth"],
    )
    db.add(row)
    db.commit()
    db.refresh(row)
    return row


def list_net_worth_history(db: Session, user_id: str, limit: int = 365) -> list[dict[str, Any]]:
    rows = (
        db.query(NetWorthSnapshot)
        .filter(NetWorthSnapshot.user_id == user_id)
        .order_by(NetWorthSnapshot.snapshot_date.desc())
        .limit(limit)
        .all()
    )
    return [
        {
            "snapshot_date": r.snapshot_date.isoformat(),
            "total_assets": float(r.total_assets or 0),
            "total_liabilities": float(r.total_liabilities or 0),
            "net_worth": float(r.net_worth or 0),
        }
        for r in reversed(rows)
    ]
