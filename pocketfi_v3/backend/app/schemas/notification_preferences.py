from __future__ import annotations

from typing import Literal

from pydantic import BaseModel, Field


NotificationPrefKey = Literal[
    "subscription_renewal",
    "recurring_payment",
    "weekly_portfolio",
    "budget_alerts",
    "daily_transaction_reminder",
]


class NotificationChannelPrefs(BaseModel):
    email: bool = False
    inApp: bool = False


class NotificationPreferencesPayload(BaseModel):
    subscription_renewal: NotificationChannelPrefs = Field(
        default_factory=lambda: NotificationChannelPrefs(email=True, inApp=True)
    )
    recurring_payment: NotificationChannelPrefs = Field(
        default_factory=lambda: NotificationChannelPrefs(email=True, inApp=True)
    )
    weekly_portfolio: NotificationChannelPrefs = Field(
        default_factory=lambda: NotificationChannelPrefs(email=True, inApp=False)
    )
    budget_alerts: NotificationChannelPrefs = Field(
        default_factory=lambda: NotificationChannelPrefs(email=False, inApp=True)
    )
    daily_transaction_reminder: NotificationChannelPrefs = Field(
        default_factory=lambda: NotificationChannelPrefs(email=False, inApp=False)
    )
