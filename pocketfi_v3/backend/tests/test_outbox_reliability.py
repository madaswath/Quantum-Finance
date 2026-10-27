"""Gate C — outbox state machine and idempotent consumers."""

from __future__ import annotations

import json
import uuid
from datetime import datetime, timedelta, timezone
from unittest.mock import patch

import pytest

from app.models.events import DomainOutboxConsumerReceipt, DomainOutboxEvent
from app.models.finance import Notification
from app.core.database import SessionLocal
from app.services.domain_event_service import (
    MAX_OUTBOX_ATTEMPTS,
    NOTIFICATION_CONSUMER,
    emit_domain_event,
    process_outbox_event,
)


def _process_event(event_id) -> bool:
    session = SessionLocal()
    try:
        return process_outbox_event(session, event_id)
    finally:
        session.close()


def _pending_event(db, user_id: str, event_type: str = "TransactionCreated") -> DomainOutboxEvent:
    row = emit_domain_event(
        db,
        user_id=user_id,
        event_type=event_type,
        payload={"transaction_id": str(uuid.uuid4()), "amount": 100.0, "type": "expense"},
    )
    db.commit()
    return row


def test_outbox_pending_to_processed(db, auth_headers):
    _, profile = auth_headers
    event = _pending_event(db, profile.user_id)
    assert _process_event(event.id) is True
    db.expire_all()
    row = db.query(DomainOutboxEvent).filter(DomainOutboxEvent.id == event.id).one()
    assert row.status == "processed"
    assert row.processed_at is not None


def test_outbox_replay_does_not_duplicate_notifications(db, auth_headers):
    _, profile = auth_headers
    event = _pending_event(db, profile.user_id)
    with patch("app.services.domain_event_service._record_consumer_receipt"):
        assert _process_event(event.id) is True
    count_after_first = (
        db.query(Notification)
        .filter(Notification.user_id == profile.user_id, Notification.message.like(f"evt:{event.id}|%"))
        .count()
    )
    db.expire_all()
    row = db.query(DomainOutboxEvent).filter(DomainOutboxEvent.id == event.id).one()
    row.status = "pending"
    row.processed_at = None
    db.commit()
    assert _process_event(event.id) is True
    count_after_second = (
        db.query(Notification)
        .filter(Notification.user_id == profile.user_id, Notification.message.like(f"evt:{event.id}|%"))
        .count()
    )
    assert count_after_second == count_after_first
    receipts = (
        db.query(DomainOutboxConsumerReceipt)
        .filter(
            DomainOutboxConsumerReceipt.event_id == event.id,
            DomainOutboxConsumerReceipt.consumer == NOTIFICATION_CONSUMER,
        )
        .count()
    )
    assert receipts == 1


def test_outbox_failure_retry_then_dead(db, auth_headers):
    _, profile = auth_headers
    event = _pending_event(db, profile.user_id)

    with patch(
        "app.services.notification_intelligence_service.evaluate_intelligent_notifications",
        side_effect=RuntimeError("simulated handler failure"),
    ):
        with patch("app.services.domain_event_service._backoff_seconds", return_value=0):
            for _ in range(MAX_OUTBOX_ATTEMPTS + 2):
                row = db.query(DomainOutboxEvent).filter(DomainOutboxEvent.id == event.id).one()
                if row.status == "dead":
                    break
                row.available_at = datetime.now(timezone.utc) - timedelta(seconds=1)
                db.commit()
                _process_event(event.id)

    row = db.query(DomainOutboxEvent).filter(DomainOutboxEvent.id == event.id).one()
    assert row.status == "dead"
    assert row.attempts >= MAX_OUTBOX_ATTEMPTS


def test_stale_processing_lease_reclaimed(db, auth_headers):
    _, profile = auth_headers
    event = _pending_event(db, profile.user_id)
    event.status = "processing"
    event.available_at = datetime.now(timezone.utc) - timedelta(minutes=1)
    db.commit()
    assert _process_event(event.id) is True
    db.refresh(event)
    assert event.status == "processed"
