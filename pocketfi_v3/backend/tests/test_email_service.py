"""Email configuration, outbox, and fail-closed behavior."""

from __future__ import annotations

from datetime import datetime, timedelta, timezone
from unittest.mock import MagicMock, patch

import pytest
from sqlalchemy.orm import Session

from app.services.email import (
    EmailDeliveryError,
    OUTBOX_IN_PROGRESS,
    OUTBOX_QUEUED,
    OUTBOX_SENT,
    _claim_email_outbox_rows,
    _reclaim_stale_email_outbox_leases,
    enqueue_email,
    process_email_outbox,
    send_email,
    send_email_sync,
    smtp_configured,
)
from tests.conftest import _postgres_reachable

requires_postgres = pytest.mark.skipif(
    not _postgres_reachable(),
    reason="PostgreSQL not reachable for integration tests",
)


def test_smtp_not_configured_by_default():
    with patch("app.services.email.settings") as mock_settings:
        mock_settings.SMTP_HOST = ""
        mock_settings.SMTP_USER = ""
        mock_settings.SMTP_PASSWORD = ""
        assert smtp_configured() is False


def test_send_email_sync_raises_without_smtp():
    with patch("app.services.email.smtp_configured", return_value=False):
        with pytest.raises(EmailDeliveryError, match="not configured"):
            send_email_sync("a@example.com", "hi", "body")


def test_send_email_returns_false_without_smtp():
    with patch("app.services.email.smtp_configured", return_value=False):
        assert send_email("a@example.com", "hi", "body") is False


def test_reclaim_stale_email_outbox_leases_resets_to_queued():
    from app.models.finance import EmailOutbox

    now = datetime.now(timezone.utc)
    row = EmailOutbox(
        to_email="u@example.com",
        subject="S",
        body_text="B",
        status=OUTBOX_IN_PROGRESS,
        leased_until=now - timedelta(minutes=1),
    )
    db = MagicMock()
    db.query.return_value.filter.return_value.all.return_value = [row]
    _reclaim_stale_email_outbox_leases(db, now)
    assert row.status == OUTBOX_QUEUED
    assert row.leased_until is None
    db.commit.assert_called_once()


@patch("app.services.email.settings")
def test_claim_email_outbox_rows_uses_skip_locked(mock_settings):
    mock_settings.EMAIL_OUTBOX_LEASE_SECONDS = 120
    db = MagicMock()
    row = MagicMock()
    row.attempts = 0
    query = db.query.return_value
    query.filter.return_value.order_by.return_value.limit.return_value.with_for_update.return_value.all.return_value = [
        row
    ]
    now = datetime.now(timezone.utc)
    claimed = _claim_email_outbox_rows(db, now=now, limit=5, max_attempts=5)
    assert claimed == [row]
    assert row.status == OUTBOX_IN_PROGRESS
    assert row.leased_until == now + timedelta(seconds=120)
    assert row.attempts == 1
    query.filter.return_value.order_by.return_value.limit.return_value.with_for_update.assert_called_once_with(
        skip_locked=True
    )
    db.commit.assert_called_once()


@patch("app.services.email.send_email_sync")
@patch("app.services.email.smtp_configured", return_value=True)
@requires_postgres
def test_process_email_outbox_marks_sent(mock_configured, mock_sync, db: Session):
    from app.models.finance import EmailOutbox

    row = EmailOutbox(
        to_email="user@example.com",
        subject="Test",
        body_text="Hello",
        status=OUTBOX_QUEUED,
    )
    db.add(row)
    db.commit()

    count = process_email_outbox(db, limit=10)
    assert count == 1
    mock_sync.assert_called_once()
    db.refresh(row)
    assert row.status == OUTBOX_SENT


@patch("app.services.email.smtp_configured", return_value=True)
@requires_postgres
def test_enqueue_email_idempotent_key(mock_configured, db: Session):
    first = enqueue_email(
        db,
        to_email="u@example.com",
        subject="S",
        body_text="B",
        idempotency_key="otp:1",
    )
    second = enqueue_email(
        db,
        to_email="u@example.com",
        subject="S",
        body_text="B",
        idempotency_key="otp:1",
    )
    db.commit()
    assert first is not None
    assert second is not None
    assert first.id == second.id
