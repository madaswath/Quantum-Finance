"""Daily activity reminder — scheduler, idempotency, and in-app suppression."""

from __future__ import annotations

from datetime import date
from unittest.mock import MagicMock, patch

import pytest
from sqlalchemy.orm import Session

from app.models.finance import DailyReminderBatchRun, DailyReminderDelivery, Notification, Transaction
from app.models.user import Profile
from app.services.daily_activity_reminder_service import (
    DELIVERY_SENT,
    REMINDER_TYPE,
    _marker_for,
    _try_claim_batch_run,
    _try_claim_email_delivery,
    on_transaction_logged,
    resolve_daily_activity_reminders_for_user,
    run_daily_activity_reminder_batch,
)
from app.workers.job_service import run_scheduled_maintenance
from tests.conftest import _postgres_reachable, create_test_profile

requires_postgres = pytest.mark.skipif(
    not _postgres_reachable(),
    reason="PostgreSQL not reachable for integration tests",
)


def test_run_scheduled_maintenance_invoked_independently_of_jobs():
    """Maintenance hook must run even when a queued job is claimed."""
    db = MagicMock()
    from app.workers import job_service

    with patch.object(job_service, "run_scheduled_maintenance") as maintenance:
        with patch.object(job_service, "claim_next_queued_job", return_value=object()):
            with patch.object(job_service, "execute_claimed_job"):
                with patch.object(job_service, "SessionLocal", return_value=db):
                    with patch.object(job_service, "time"):
                        job_service.run_worker_loop(run_once=True)
    maintenance.assert_called_once_with(db)


def test_run_scheduled_maintenance_calls_daily_batch():
    db = MagicMock()
    with patch("app.services.domain_event_service.process_pending_events"):
        with patch("app.services.email.process_email_outbox"):
            with patch(
                "app.services.daily_activity_reminder_service.run_daily_activity_reminder_batch"
            ) as batch:
                run_scheduled_maintenance(db)
    batch.assert_called_once_with(db)


@requires_postgres
def test_batch_run_claim_is_idempotent(db: Session):
    day = date(2026, 3, 27)
    first = _try_claim_batch_run(db, day)
    second = _try_claim_batch_run(db, day)
    assert first is not None
    assert second is None
    assert db.query(DailyReminderBatchRun).filter(DailyReminderBatchRun.run_date == day).count() == 1


@requires_postgres
def test_email_delivery_claim_conflict_keeps_session_usable(db: Session):
    profile = create_test_profile(db)
    day = date(2026, 3, 28)
    first = _try_claim_email_delivery(db, profile.user_id, day)
    db.commit()
    second = _try_claim_email_delivery(db, profile.user_id, day)
    assert first is not None
    assert second is None
    assert db.query(Profile).filter(Profile.user_id == profile.user_id).first() is not None


@requires_postgres
def test_email_delivery_claim_is_idempotent(db: Session):
    profile = create_test_profile(db)
    day = date(2026, 3, 28)
    a = _try_claim_email_delivery(db, profile.user_id, day)
    b = _try_claim_email_delivery(db, profile.user_id, day)
    assert a is not None
    assert b is None
    assert (
        db.query(DailyReminderDelivery)
        .filter(
            DailyReminderDelivery.user_id == profile.user_id,
            DailyReminderDelivery.reminder_date == day,
        )
        .count()
        == 1
    )


@requires_postgres
def test_resolve_daily_reminder_after_transaction(db: Session):
    profile = create_test_profile(db)
    day = date(2026, 3, 29)
    marker = _marker_for(day)
    db.add(
        Notification(
            user_id=profile.user_id,
            title="Log today's money",
            message=f"{marker}|Please log transactions.",
            type=REMINDER_TYPE,
            status="pending",
        )
    )
    db.add(
        Transaction(
            user_id=profile.user_id,
            amount=100,
            type="expense",
            category="Food",
            merchant="Test",
            transaction_date=day,
        )
    )
    db.commit()

    on_transaction_logged(db, profile.user_id, day)
    pending = (
        db.query(Notification)
        .filter(
            Notification.user_id == profile.user_id,
            Notification.type == REMINDER_TYPE,
            Notification.status == "pending",
        )
        .count()
    )
    assert pending == 0


@requires_postgres
def test_resolve_daily_reminder_direct(db: Session):
    profile = create_test_profile(db)
    day = date(2026, 3, 30)
    marker = _marker_for(day)
    db.add(
        Notification(
            user_id=profile.user_id,
            title="Log today's money",
            message=f"{marker}|Nudge",
            type=REMINDER_TYPE,
            status="pending",
        )
    )
    db.commit()
    count = resolve_daily_activity_reminders_for_user(db, profile.user_id, day=day)
    assert count == 1


@patch("app.services.daily_activity_reminder_service._send_reminder_email")
@patch("app.services.daily_activity_reminder_service._today_ist")
@requires_postgres
def test_run_batch_force_records_delivery(mock_today, mock_send, db: Session):
    profile = create_test_profile(db)
    import json

    day = date(2026, 4, 1)
    mock_today.return_value = day
    profile.notification_preferences = json.dumps(
        {"daily_transaction_reminder": {"email": True, "inApp": False}}
    )
    db.commit()
    result = run_daily_activity_reminder_batch(db, force=True)
    assert result["emailed"] == 1
    mock_send.assert_called_once()
    delivery = (
        db.query(DailyReminderDelivery)
        .filter(DailyReminderDelivery.user_id == profile.user_id, DailyReminderDelivery.reminder_date == day)
        .one()
    )
    assert delivery.status == DELIVERY_SENT
