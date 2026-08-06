from datetime import datetime, timezone
from decimal import Decimal
from types import SimpleNamespace
from unittest.mock import AsyncMock, MagicMock
from uuid import uuid4

import pytest

from app.repositories.insight_repository import InsightContext, InsightRepository
from app.services.insights.insight_service import InsightService


def _tx(amount: float, flow: str, category: str, year: int, month: int, day: int = 15):
    return SimpleNamespace(
        amount=amount,
        flow_direction=flow,
        category=category,
        period=datetime(year, month, day, tzinfo=timezone.utc),
    )


@pytest.fixture
def insight_service():
    repo = MagicMock(spec=InsightRepository)
    user = SimpleNamespace(id=uuid4())
    profile = SimpleNamespace(
        name="Aswath",
        accounts=[
            {"category": "Savings", "startingBalance": 200000},
            {"category": "Investments", "startingBalance": 50000},
        ],
        goals=[{"target": "Emergency Fund", "amount_required_today": 300000, "amount_available_today": 50000}],
        category_budgets={"Food": 10000, "Dining": 5000},
    )
    dashboard_ctx = SimpleNamespace(
        user_id=user.id,
        profile=profile,
        transactions=[
            _tx(100000, "Income", "Salary", 2026, 8),
            _tx(9000, "Exp.", "Food", 2026, 8),
            _tx(4000, "Exp.", "Dining", 2026, 8),
            _tx(80000, "Income", "Salary", 2026, 7),
            _tx(3000, "Exp.", "Food", 2026, 7),
            _tx(2000, "Exp.", "Dining", 2026, 7),
        ],
        as_of=datetime(2026, 8, 15, tzinfo=timezone.utc),
        accounts=profile.accounts,
        goals=profile.goals,
        category_budgets=profile.category_budgets,
        user_name="Aswath",
    )
    ctx = InsightContext(dashboard=dashboard_ctx, burn_rates=[])
    repo.load_context = AsyncMock(return_value=ctx)
    return InsightService(repo), user


@pytest.mark.asyncio
async def test_get_insights_returns_ranked_active_insights(insight_service):
    service, user = insight_service
    response = await service.get_insights(user)

    assert response.total > 0
    assert all(i.status == "active" for i in response.insights)
    assert all(i.score >= 0 for i in response.insights)


@pytest.mark.asyncio
async def test_get_high_priority_filters_severity(insight_service):
    service, user = insight_service
    response = await service.get_high_priority(user, limit=3)

    assert response.total <= 3
    assert len(response.insights) <= 3


@pytest.mark.asyncio
async def test_dismiss_and_complete_insight(insight_service):
    service, user = insight_service
    all_insights = await service.get_insights(user)
    insight_id = all_insights.insights[0].id

    dismissed = await service.dismiss(user, insight_id)
    assert dismissed.success
    assert dismissed.status == "dismissed"

    active_after_dismiss = await service.get_insights(user)
    assert insight_id not in {i.id for i in active_after_dismiss.insights}

    completed = await service.complete(user, insight_id)
    assert completed.success
    assert completed.status == "completed"

    history = await service.get_history(user)
    assert history.total >= 2


@pytest.mark.asyncio
async def test_budget_warning_generated_for_high_usage(insight_service):
    service, user = insight_service
    response = await service.get_insights(user)

    budget_insights = [i for i in response.insights if i.category == "Budget"]
    assert len(budget_insights) > 0
    assert any(i.type == "BudgetWarning" for i in budget_insights)
