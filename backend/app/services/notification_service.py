from dataclasses import dataclass, field
from datetime import datetime, timedelta, timezone
from uuid import UUID

from app.models import User
from app.schemas.insight import InsightSchema
from app.schemas.notification import (
    ActivityTimelineEntrySchema,
    ActivityTimelineResponse,
    NotificationActionResponse,
    NotificationActionSchema,
    NotificationCategory,
    NotificationListResponse,
    NotificationSchema,
    NotificationSeverity,
    NotificationSource,
    NotificationStatus,
    NotificationSummaryResponse,
    NotificationType,
)
from app.services.insights.insight_service import InsightService


@dataclass
class _NotificationUserState:
    read: set[str] = field(default_factory=set)
    pinned: set[str] = field(default_factory=set)
    dismissed: set[str] = field(default_factory=set)


_NOTIFICATION_STATES: dict[UUID, _NotificationUserState] = {}


_CATEGORY_MAP: dict[str, NotificationCategory] = {
    "Budget": "Budget",
    "Goal": "Goals",
    "Portfolio": "Portfolio",
    "Subscription": "Subscription",
    "Cashflow": "Financial",
    "Arthur": "Arthur",
}

_TYPE_MAP: dict[str, NotificationType] = {
    "BudgetWarning": "budget_alert",
    "BudgetRecovered": "budget_alert",
    "BudgetOpportunity": "budget_alert",
    "GoalRisk": "goal_reminder",
    "GoalMilestone": "goal_reminder",
    "GoalCompleted": "goal_reminder",
    "RenewalUpcoming": "subscription_renewal",
    "UnusedSubscription": "subscription_renewal",
    "DuplicateSubscription": "subscription_renewal",
    "Welcome": "arthur_message",
}


class NotificationService:
    """Aggregates proactive items from InsightService — no owned business logic."""

    def __init__(self, insight_service: InsightService):
        self.insight_service = insight_service

    def _state(self, user_id: UUID) -> _NotificationUserState:
        if user_id not in _NOTIFICATION_STATES:
            _NOTIFICATION_STATES[user_id] = _NotificationUserState()
        return _NOTIFICATION_STATES[user_id]

    def _notification_id(self, insight_id: str) -> str:
        return f"ntf-{insight_id}"

    def _insight_id_from_notification(self, notification_id: str) -> str:
        if notification_id.startswith("ntf-"):
            return notification_id[4:]
        return notification_id

    def _from_insight(self, insight: InsightSchema, user_id: UUID) -> NotificationSchema:
        state = self._state(user_id)
        nid = self._notification_id(insight.id)
        category = _CATEGORY_MAP.get(insight.category, "Financial")
        ntype = _TYPE_MAP.get(insight.type, "insight")
        if insight.category == "Arthur":
            ntype = "arthur_message"

        is_read = nid in state.read
        is_pinned = nid in state.pinned
        if nid in state.dismissed or insight.status == "dismissed":
            status: NotificationStatus = "dismissed"
        elif insight.status == "completed":
            status = "completed"
        elif is_pinned:
            status = "pinned"
        elif is_read:
            status = "read"
        else:
            status = "active"

        deep_link = insight.actions[0].route if insight.actions else None
        if insight.capabilities and "notification" in insight.capabilities:
            deep_link = deep_link or "/activity"

        return NotificationSchema(
            id=nid,
            type=ntype,
            category=category,
            severity=insight.severity,
            title=insight.title,
            message=insight.description,
            summary=insight.summary,
            created_at=insight.created_at,
            expires_at=insight.expires_at,
            is_read=is_read,
            is_pinned=is_pinned,
            source="insight",
            source_id=insight.id,
            actions=[
                NotificationActionSchema(label=a.label, route=a.route, command=a.command)
                for a in insight.actions
            ],
            deep_link=deep_link,
            status=status,
        )

    async def _all_insight_notifications(self, user: User) -> list[NotificationSchema]:
        generated = await self.insight_service._generate_insights(user)
        with_status = self.insight_service._apply_status(generated, user.id)
        return [self._from_insight(i, user.id) for i in with_status]

    async def get_notifications(self, user: User) -> NotificationListResponse:
        all_items = await self._all_insight_notifications(user)
        active = [n for n in all_items if n.status in ("active", "read", "pinned")]
        active.sort(key=lambda n: (-int(n.is_pinned), -self._severity_rank(n.severity), n.created_at), reverse=False)
        return NotificationListResponse(notifications=active, total=len(active))

    async def get_summary(self, user: User) -> NotificationSummaryResponse:
        all_items = await self._all_insight_notifications(user)
        unread = [n for n in all_items if n.status == "active" and not n.is_read]
        critical = [n for n in unread if n.severity in ("high", "medium", "warning")]
        pinned = [n for n in all_items if n.is_pinned]
        return NotificationSummaryResponse(
            total_new=len(unread),
            critical_count=len(critical),
            unread_count=len(unread),
            pinned_count=len(pinned),
        )

    async def get_timeline(self, user: User) -> ActivityTimelineResponse:
        all_items = await self._all_insight_notifications(user)
        history = await self.insight_service.get_history(user)
        entries: list[ActivityTimelineEntrySchema] = []

        for insight in history.insights:
            n = self._from_insight(insight, user.id)
            entries.append(self._to_timeline_entry(n))

        for n in all_items:
            if n.status == "active":
                entries.append(self._to_timeline_entry(n))

        entries.sort(key=lambda e: e.created_at, reverse=True)
        seen: set[str] = set()
        unique: list[ActivityTimelineEntrySchema] = []
        for e in entries:
            if e.id in seen:
                continue
            seen.add(e.id)
            unique.append(e)

        return ActivityTimelineResponse(entries=unique[:50], total=len(unique))

    def _to_timeline_entry(self, n: NotificationSchema) -> ActivityTimelineEntrySchema:
        when, when_label = self._time_bucket(n.created_at)
        icon = "smart_toy" if n.category == "Arthur" else "insights"
        if n.type == "goal_reminder":
            icon = "flag"
        elif n.type == "budget_alert":
            icon = "account_balance_wallet"
        elif n.type == "subscription_renewal":
            icon = "event_repeat"

        return ActivityTimelineEntrySchema(
            id=f"timeline-{n.id}",
            label=n.title,
            detail=n.summary or n.message,
            when=when,
            when_label=when_label,
            icon=icon,
            category=n.category,
            deep_link=n.deep_link,
            created_at=n.created_at,
        )

    def _time_bucket(self, dt: datetime) -> tuple[str, str]:
        now = datetime.now(timezone.utc)
        if dt.tzinfo is None:
            dt = dt.replace(tzinfo=timezone.utc)
        today = now.date()
        created = dt.date()
        if created == today:
            return "today", "Today"
        if created == today - timedelta(days=1):
            return "yesterday", "Yesterday"
        if created >= today - timedelta(days=7):
            return "last_week", "Last week"
        return "older", created.strftime("%b %d")

    def _severity_rank(self, severity: NotificationSeverity) -> int:
        ranks = {"high": 4, "warning": 3, "medium": 2, "success": 1, "low": 0, "info": 0}
        return ranks.get(severity, 0)

    async def mark_read(self, user: User, notification_id: str) -> NotificationActionResponse:
        await self._ensure_exists(user, notification_id)
        self._state(user.id).read.add(notification_id)
        return NotificationActionResponse(success=True, notification_id=notification_id, status="read")

    async def pin(self, user: User, notification_id: str) -> NotificationActionResponse:
        await self._ensure_exists(user, notification_id)
        self._state(user.id).pinned.add(notification_id)
        return NotificationActionResponse(success=True, notification_id=notification_id, status="pinned")

    async def dismiss(self, user: User, notification_id: str) -> NotificationActionResponse:
        await self._ensure_exists(user, notification_id)
        insight_id = self._insight_id_from_notification(notification_id)
        await self.insight_service.dismiss(user, insight_id)
        self._state(user.id).dismissed.add(notification_id)
        return NotificationActionResponse(success=True, notification_id=notification_id, status="dismissed")

    async def complete(self, user: User, notification_id: str) -> NotificationActionResponse:
        await self._ensure_exists(user, notification_id)
        insight_id = self._insight_id_from_notification(notification_id)
        await self.insight_service.complete(user, insight_id)
        return NotificationActionResponse(success=True, notification_id=notification_id, status="completed")

    async def _ensure_exists(self, user: User, notification_id: str) -> NotificationSchema:
        all_items = await self._all_insight_notifications(user)
        match = next((n for n in all_items if n.id == notification_id), None)
        if match is None:
            from app.exceptions.notification import NotificationNotFoundError

            raise NotificationNotFoundError()
        return match
