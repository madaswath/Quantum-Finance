from decimal import Decimal
from typing import Any, Literal, Optional

from pydantic import BaseModel, Field


class RecommendationSchema(BaseModel):
    id: str
    title: str
    message: str
    severity: Literal["info", "warning", "success"] = "info"
    action_label: Optional[str] = None
    action_route: Optional[str] = None


class ArthurInsightSchema(RecommendationSchema):
    """Structured Arthur insight — alias of recommendation for briefing cards."""


class HealthDimensionSchema(BaseModel):
    key: str
    label: str
    score: int
    icon: str
    hint: str


class FinancialHealthResponse(BaseModel):
    score: int
    dimensions: list[HealthDimensionSchema]


class GoalSummarySchema(BaseModel):
    name: str
    target_amount: Decimal
    saved_amount: Decimal
    progress_pct: float
    timeline: Optional[str] = None


class CashFlowPointSchema(BaseModel):
    label: str
    income: Decimal
    expense: Decimal


class NetWorthPointSchema(BaseModel):
    label: str
    value: Decimal


class DashboardTrendsResponse(BaseModel):
    net_worth: list[NetWorthPointSchema]
    cash_flow: list[CashFlowPointSchema]
    months: int = 6


class DashboardSummaryResponse(BaseModel):
    net_worth: Decimal
    total_assets: Decimal
    total_liabilities: Decimal
    monthly_income: Decimal
    monthly_expenses: Decimal
    monthly_savings: Decimal
    savings_rate: float
    transaction_count: int
    goal_count: int


class DashboardBriefingResponse(BaseModel):
    """Arthur executive summary — narrative entry point for the dashboard."""

    greeting: str
    user_name: str
    health_score: int
    net_worth: Decimal
    change: Decimal = Field(description="Month-over-month cash-flow delta vs prior month")
    change_direction: Literal["up", "down", "flat"]
    savings_rate: float
    highlights: list[str]
    recommendations: list[RecommendationSchema]
    insights: list[ArthurInsightSchema]
    today_spent: Decimal
    remaining_budget: Decimal
    primary_goal_name: Optional[str] = None
    primary_goal_progress: Optional[float] = None
    potential_monthly_savings: Decimal = Decimal("0")


class MonthlySnapshotResponse(BaseModel):
    label: str
    income: Decimal
    expenses: Decimal
    savings: Decimal
    savings_rate: float
    transaction_count: int
    top_expense_category: Optional[str] = None
    top_expense_amount: Optional[Decimal] = None
    ai_summary: str


class DashboardWidgetSchema(BaseModel):
    id: str
    type: Literal["metric", "chart", "arthur", "health", "goals", "portfolio", "budget"]
    title: str
    enabled: bool = True
    order: int
    config: dict[str, Any] = Field(default_factory=dict)


class DashboardWidgetsResponse(BaseModel):
    widgets: list[DashboardWidgetSchema]
