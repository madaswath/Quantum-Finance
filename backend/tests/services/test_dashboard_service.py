from datetime import datetime, timezone
from decimal import Decimal
from types import SimpleNamespace
from unittest.mock import AsyncMock, MagicMock
from uuid import uuid4

import pytest

from app.repositories.dashboard_repository import DashboardContext, DashboardRepository
from app.repositories.insight_repository import InsightContext, InsightRepository
from app.schemas.insight import InsightListResponse, InsightSchema
from app.services.dashboard_service import DashboardService
from app.services.insights.insight_service import InsightService


def _tx(amount: float, flow: str, category: str, year: int, month: int, day: int = 15):
    return SimpleNamespace(
        amount=amount,
        flow_direction=flow,
        category=category,
        period=datetime(year, month, day, tzinfo=timezone.utc),
    )


@pytest.fixture
def dashboard_service():
    dashboard_repo = MagicMock(spec=DashboardRepository)
    insight_repo = MagicMock(spec=InsightRepository)
    insight_service = InsightService(insight_repo)
    service = DashboardService(dashboard_repo, insight_service)
    user = SimpleNamespace(id=uuid4())
    profile = SimpleNamespace(
        name="Aswath",
        accounts=[
            {"category": "Savings", "startingBalance": 100000},
            {"category": "Liabilities", "startingBalance": -20000},
        ],
        goals=[{"target": "House", "amount_required_today": 1000000, "amount_available_today": 250000}],
        category_budgets={"Food": 10000},
    )
    ctx = DashboardContext(
        user_id=user.id,
        profile=profile,
        transactions=[
            _tx(80000, "Income", "Salary", 2026, 8),
            _tx(30000, "Exp.", "Food", 2026, 8),
            _tx(70000, "Income", "Salary", 2026, 7),
            _tx(25000, "Exp.", "Food", 2026, 7),
        ],
    )
    dashboard_repo.load_context = AsyncMock(return_value=ctx)
    insight_repo.load_context = AsyncMock(
        return_value=InsightContext(dashboard=ctx, burn_rates=[])
    )
    return service, user


@pytest.mark.asyncio
async def test_get_briefing_returns_executive_summary(dashboard_service):
    service, user = dashboard_service
    briefing = await service.get_briefing(user)

    assert briefing.greeting
    assert briefing.user_name == "Aswath"
    assert briefing.health_score > 0
    assert briefing.net_worth == Decimal("80000")
    assert len(briefing.highlights) > 0
    assert len(briefing.recommendations) > 0
    assert len(briefing.insights) > 0


@pytest.mark.asyncio
async def test_get_summary_returns_aggregates(dashboard_service):
    service, user = dashboard_service
    summary = await service.get_summary(user)

    assert summary.monthly_income == Decimal("80000")
    assert summary.monthly_expenses == Decimal("30000")
    assert summary.goal_count == 1


@pytest.mark.asyncio
async def test_get_widgets_returns_registry(dashboard_service):
    service, user = dashboard_service
    widgets = await service.get_widgets(user)

    assert len(widgets.widgets) >= 4
    assert any(w.id == "briefing" for w in widgets.widgets)
