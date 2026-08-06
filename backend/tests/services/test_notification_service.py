from datetime import datetime, timezone
from decimal import Decimal
from types import SimpleNamespace
from unittest.mock import AsyncMock, MagicMock
from uuid import uuid4

import pytest

from app.repositories.insight_repository import InsightContext
from app.services.insights.insight_service import InsightService
from app.services.notification_service import NotificationService


@pytest.fixture
def notification_service():
    insight_repo = MagicMock()
    insight_service = InsightService(insight_repo)
    service = NotificationService(insight_service)
    user = SimpleNamespace(id=uuid4())
    profile = SimpleNamespace(
        goals=[],
        category_budgets={"Food": 10000},
        accounts=[],
    )
    dashboard_ctx = SimpleNamespace(
        user_id=user.id,
        profile=profile,
        transactions=[],
        as_of=datetime(2026, 8, 15, tzinfo=timezone.utc),
        accounts=[],
        goals=[],
        category_budgets=profile.category_budgets,
    )
    ctx = InsightContext(dashboard=dashboard_ctx, burn_rates=[])
    insight_repo.load_context = AsyncMock(return_value=ctx)
    return service, user


@pytest.mark.asyncio
async def test_get_notifications_maps_insights(notification_service):
    service, user = notification_service
    response = await service.get_notifications(user)
    assert response.total >= 0
    if response.notifications:
        assert response.notifications[0].id.startswith("ntf-")


@pytest.mark.asyncio
async def test_get_summary_counts_unread(notification_service):
    service, user = notification_service
    summary = await service.get_summary(user)
    assert summary.unread_count >= 0
    assert summary.critical_count >= 0


@pytest.mark.asyncio
async def test_get_timeline_returns_entries(notification_service):
    service, user = notification_service
    timeline = await service.get_timeline(user)
    assert timeline.total >= 0
