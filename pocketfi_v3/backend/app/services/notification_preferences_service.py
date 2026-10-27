from __future__ import annotations

import json
from typing import Any

from sqlalchemy.orm import Session

from app.models.user import Profile
from app.schemas.notification_preferences import NotificationChannelPrefs, NotificationPreferencesPayload


def default_notification_preferences() -> dict[str, Any]:
    return NotificationPreferencesPayload().model_dump()


def _merge_channel(defaults: dict[str, bool], stored: dict[str, Any] | None) -> dict[str, bool]:
    base = dict(defaults)
    if not stored:
        return base
    if "email" in stored:
        base["email"] = bool(stored["email"])
    if "inApp" in stored:
        base["inApp"] = bool(stored["inApp"])
    return base


def parse_notification_preferences(raw: str | None) -> NotificationPreferencesPayload:
    defaults = default_notification_preferences()
    if not raw:
        return NotificationPreferencesPayload.model_validate(defaults)
    try:
        stored = json.loads(raw)
    except (json.JSONDecodeError, TypeError):
        return NotificationPreferencesPayload.model_validate(defaults)
    if not isinstance(stored, dict):
        return NotificationPreferencesPayload.model_validate(defaults)

    merged: dict[str, Any] = {}
    for key, default_channels in defaults.items():
        merged[key] = _merge_channel(default_channels, stored.get(key) if isinstance(stored.get(key), dict) else None)
    return NotificationPreferencesPayload.model_validate(merged)


def get_profile_notification_preferences(profile: Profile) -> NotificationPreferencesPayload:
    raw = getattr(profile, "notification_preferences", None)
    return parse_notification_preferences(raw)


def save_profile_notification_preferences(
    db: Session,
    profile: Profile,
    payload: NotificationPreferencesPayload,
) -> NotificationPreferencesPayload:
    profile.notification_preferences = json.dumps(payload.model_dump())
    db.add(profile)
    db.commit()
    db.refresh(profile)
    return get_profile_notification_preferences(profile)


def channel_enabled(prefs: NotificationPreferencesPayload, key: str, channel: str) -> bool:
    block = getattr(prefs, key, None)
    if not isinstance(block, NotificationChannelPrefs):
        return False
    if channel == "email":
        return block.email
    if channel == "inApp":
        return block.inApp
    return False
