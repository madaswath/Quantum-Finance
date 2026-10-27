"""PostgreSQL-backed domain outbox — reliable async side effects without Kafka."""

from __future__ import annotations

import json
import logging
from datetime import datetime, timedelta, timezone
from typing import Any

from sqlalchemy.orm import Session

from app.core.observability import metrics_registry
from app.models.events import DomainOutboxConsumerReceipt, DomainOutboxEvent

logger = logging.getLogger("pocketfi.outbox")

MAX_OUTBOX_ATTEMPTS = 5
PROCESSING_LEASE_SECONDS = 300
NOTIFICATION_CONSUMER = "notification_intelligence"

NOTIFICATION_EVENT_TYPES = frozenset(
    {
        "TransactionCreated",
        "BudgetUpdated",
        "GoalContributionAdded",
        "OfflineMutationApplied",
    }
)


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


def _backoff_seconds(attempts: int) -> int:
    return min(3600, 30 * (2 ** max(0, attempts - 1)))


def _consumer_receipt_exists(db: Session, event_id, consumer: str) -> bool:
    return (
        db.query(DomainOutboxConsumerReceipt)
        .filter(
            DomainOutboxConsumerReceipt.event_id == event_id,
            DomainOutboxConsumerReceipt.consumer == consumer,
        )
        .first()
        is not None
    )


def _record_consumer_receipt(db: Session, event_id, consumer: str) -> None:
    if _consumer_receipt_exists(db, event_id, consumer):
        return
    db.add(DomainOutboxConsumerReceipt(event_id=event_id, consumer=consumer))
    db.flush()


def _dispatch_event_handlers(db: Session, row: DomainOutboxEvent) -> None:
    if not row.user_id:
        return
    if row.event_type not in NOTIFICATION_EVENT_TYPES:
        return
    if _consumer_receipt_exists(db, row.id, NOTIFICATION_CONSUMER):
        return  # idempotent replay — side effects already applied

    from app.services.notification_intelligence_service import evaluate_intelligent_notifications

    evaluate_intelligent_notifications(db, row.user_id, source_event_id=str(row.id))
    _record_consumer_receipt(db, row.id, NOTIFICATION_CONSUMER)


def _reclaim_stale_processing(db: Session, now: datetime) -> None:
    stale = (
        db.query(DomainOutboxEvent)
        .filter(
            DomainOutboxEvent.status == "processing",
            DomainOutboxEvent.available_at <= now,
        )
        .all()
    )
    for row in stale:
        row.status = "pending"
        metrics_registry.inc_counter("outbox_reclaims_total", labels={"reason": "lease_expired"})
    if stale:
        db.commit()


def process_outbox_event(db: Session, event_id) -> bool:
    """Process one outbox row by id (tests and targeted recovery)."""
    now = datetime.now(timezone.utc)
    row = (
        db.query(DomainOutboxEvent)
        .filter(DomainOutboxEvent.id == event_id)
        .with_for_update(skip_locked=True)
        .first()
    )
    if not row:
        return False
    if row.status == "processing" and row.available_at and row.available_at > now:
        return False
    if row.status not in {"pending", "failed", "processing"}:
        return False

    lease_until = now + timedelta(seconds=PROCESSING_LEASE_SECONDS)
    row.status = "processing"
    row.available_at = lease_until
    db.commit()

    try:
        _dispatch_event_handlers(db, row)
        row.status = "processed"
        row.processed_at = datetime.now(timezone.utc)
        row.last_error = None
        row.attempts = int(row.attempts or 0) + 1
        db.commit()
        metrics_registry.inc_counter("outbox_events_total", labels={"status": "processed"})
        return True
    except Exception as exc:
        db.rollback()
        row = db.query(DomainOutboxEvent).filter(DomainOutboxEvent.id == event_id).first()
        if not row:
            return False
        row.attempts = int(row.attempts or 0) + 1
        row.last_error = str(exc)[:2000]
        if row.attempts >= MAX_OUTBOX_ATTEMPTS:
            row.status = "dead"
            metrics_registry.inc_counter("outbox_events_total", labels={"status": "dead"})
        else:
            row.status = "failed"
            row.available_at = now + timedelta(seconds=_backoff_seconds(row.attempts))
            metrics_registry.inc_counter("outbox_events_total", labels={"status": "failed"})
        db.commit()
        return False


def process_pending_events(db: Session, *, limit: int = 50) -> int:
    """Worker entry: claim, dispatch idempotent handlers, mark processed or schedule retry."""
    now = datetime.now(timezone.utc)
    _reclaim_stale_processing(db, now)

    claimable_statuses = ("pending", "failed")
    rows = (
        db.query(DomainOutboxEvent)
        .filter(
            DomainOutboxEvent.status.in_(claimable_statuses),
            DomainOutboxEvent.available_at <= now,
        )
        .order_by(DomainOutboxEvent.created_at.asc())
        .limit(limit)
        .with_for_update(skip_locked=True)
        .all()
    )

    processed = 0
    for row in rows:
        lease_until = now + timedelta(seconds=PROCESSING_LEASE_SECONDS)
        row.status = "processing"
        row.available_at = lease_until
        db.commit()

        try:
            _dispatch_event_handlers(db, row)
            row.status = "processed"
            row.processed_at = datetime.now(timezone.utc)
            row.last_error = None
            row.attempts = int(row.attempts or 0) + 1
            db.commit()
            processed += 1
            metrics_registry.inc_counter("outbox_events_total", labels={"status": "processed"})
        except Exception as exc:
            db.rollback()
            row = db.query(DomainOutboxEvent).filter(DomainOutboxEvent.id == row.id).first()
            if not row:
                continue
            row.attempts = int(row.attempts or 0) + 1
            row.last_error = str(exc)[:2000]
            if row.attempts >= MAX_OUTBOX_ATTEMPTS:
                row.status = "dead"
                metrics_registry.inc_counter("outbox_events_total", labels={"status": "dead"})
                logger.warning(
                    "Outbox event dead after max attempts",
                    extra={"extra_fields": {"event_id": str(row.id), "event_type": row.event_type}},
                )
            else:
                row.status = "failed"
                row.available_at = now + timedelta(seconds=_backoff_seconds(row.attempts))
                metrics_registry.inc_counter("outbox_events_total", labels={"status": "failed"})
            db.commit()

    return processed
