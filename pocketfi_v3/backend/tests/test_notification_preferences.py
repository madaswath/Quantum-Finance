"""Notification preference parsing and daily reminder markers."""

from __future__ import annotations

import json

from app.schemas.notification_preferences import NotificationPreferencesPayload
from app.services.notification_preferences_service import parse_notification_preferences
from app.services.daily_activity_reminder_service import _marker_for
from datetime import date


def test_parse_notification_preferences_merges_partial_json():
    raw = json.dumps(
        {
            "daily_transaction_reminder": {"email": True, "inApp": True},
            "budget_alerts": {"inApp": False},
        }
    )
    prefs = parse_notification_preferences(raw)
    assert prefs.daily_transaction_reminder.email is True
    assert prefs.daily_transaction_reminder.inApp is True
    assert prefs.budget_alerts.inApp is False
    assert prefs.subscription_renewal.email is True


def test_daily_marker_format():
    assert _marker_for(date(2026, 3, 27)) == "daily:2026-03-27"


def test_default_includes_daily_reminder_key():
    payload = NotificationPreferencesPayload()
    assert hasattr(payload, "daily_transaction_reminder")
