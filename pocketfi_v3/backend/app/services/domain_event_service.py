"""PostgreSQL-backed domain outbox — reliable async side effects without Kafka."""

from __future__ import annotations

import json
from datetime import datetime, timezone
from typing import Any

from sqlalchemy.orm import Session

from app.models.events import DomainOutboxEvent


def emit_domain_event(
    db: Session,
    *,
    event_type: str,
    payload: dict[str, Any],
    user_id: str | None = None,
) -> DomainOutboxEvent:
    row = DomainOutboxEvent(
        user_id=user_id,
        event_type=event_type,
        payload=json.dumps(payload, default=str),
        status="pending",
    )
    db.add(row)
    db.flush()
    return row


def process_pending_events(db: Session, *, limit: int = 50) -> int:
    """Worker entry: mark events processed (handlers expanded over time)."""
    rows = (
        db.query(DomainOutboxEvent)
        .filter(DomainOutboxEvent.status == "pending")
        .order_by(DomainOutboxEvent.created_at.asc())
        .limit(limit)
        .all()
    )
    processed = 0
    now = datetime.now(timezone.utc)
    for row in rows:
        if row.user_id and row.event_type in {
            "TransactionCreated",
            "BudgetUpdated",
            "GoalContributionAdded",
            "OfflineMutationApplied",
        }:
            try:
                from app.services.notification_intelligence_service import evaluate_intelligent_notifications

                evaluate_intelligent_notifications(db, row.user_id)
            except Exception:
                pass
        row.status = "processed"
        row.processed_at = now
        row.attempts = int(row.attempts or 0) + 1
        processed += 1
    if processed:
        db.commit()
    return processed
