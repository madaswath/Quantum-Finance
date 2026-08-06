from datetime import datetime
from typing import Literal, Optional

from pydantic import BaseModel, Field

NotificationCategory = Literal[
    "Financial",
    "Arthur",
    "Goals",
    "Budget",
    "Portfolio",
    "Subscription",
    "Bills",
    "Security",
    "System",
]
NotificationSeverity = Literal["low", "medium", "high", "info", "warning", "success"]
NotificationType = Literal[
    "insight",
    "arthur_message",
    "goal_reminder",
    "budget_alert",
    "subscription_renewal",
    "bill_due",
    "system",
    "command_result",
]
NotificationSource = Literal["insight", "arthur", "goal", "subscription", "system", "command"]
NotificationStatus = Literal["active", "read", "dismissed", "completed", "pinned"]


class NotificationActionSchema(BaseModel):
    label: str
    route: Optional[str] = None
    command: Optional[str] = None


class NotificationSchema(BaseModel):
    id: str
    type: NotificationType
    category: NotificationCategory
    severity: NotificationSeverity
    title: str
    message: str
    summary: str = ""
    created_at: datetime
    expires_at: Optional[datetime] = None
    is_read: bool = False
    is_pinned: bool = False
    source: NotificationSource = "insight"
    source_id: Optional[str] = None
    actions: list[NotificationActionSchema] = Field(default_factory=list)
    deep_link: Optional[str] = None
    status: NotificationStatus = "active"


class ActivityTimelineEntrySchema(BaseModel):
    id: str
    label: str
    detail: str
    when: Literal["today", "yesterday", "last_week", "older"]
    when_label: str
    icon: str = "notifications"
    category: NotificationCategory = "Financial"
    deep_link: Optional[str] = None
    created_at: datetime


class NotificationListResponse(BaseModel):
    notifications: list[NotificationSchema]
    total: int


class NotificationSummaryResponse(BaseModel):
    total_new: int
    critical_count: int
    unread_count: int
    pinned_count: int


class ActivityTimelineResponse(BaseModel):
    entries: list[ActivityTimelineEntrySchema]
    total: int


class NotificationActionResponse(BaseModel):
    success: bool
    notification_id: str
    status: NotificationStatus
