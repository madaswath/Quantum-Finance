from datetime import datetime
from typing import Literal, Optional

from pydantic import BaseModel, Field

InsightCategory = Literal["Budget", "Goal", "Portfolio", "Subscription", "Cashflow", "Arthur"]
InsightSeverity = Literal["low", "medium", "high", "info", "warning", "success"]
InsightStatus = Literal["active", "dismissed", "completed"]
InsightSource = Literal["analytics", "arthur", "system"]
InsightCapability = Literal["dashboard", "arthur", "notification", "monthly-review", "mobile"]

InsightType = Literal[
    "BudgetWarning",
    "BudgetRecovered",
    "BudgetOpportunity",
    "GoalRisk",
    "GoalMilestone",
    "GoalCompleted",
    "CashflowTrend",
    "IncomeIncrease",
    "ExpenseSpike",
    "AllocationDrift",
    "Diversification",
    "InvestmentReminder",
    "UnusedSubscription",
    "RenewalUpcoming",
    "DuplicateSubscription",
    "Welcome",
]


class InsightActionSchema(BaseModel):
    label: str
    route: Optional[str] = None
    command: Optional[str] = None


class InsightSchema(BaseModel):
    id: str
    type: InsightType
    category: InsightCategory
    severity: InsightSeverity
    title: str
    description: str
    summary: str
    score: int = Field(ge=0, le=100, description="Ranking weight for feed ordering")
    confidence: float = Field(ge=0, le=1, default=1.0)
    actions: list[InsightActionSchema] = Field(default_factory=list)
    tags: list[str] = Field(default_factory=list)
    capabilities: list[InsightCapability] = Field(default_factory=list)
    source: InsightSource = "analytics"
    status: InsightStatus = "active"
    created_at: datetime
    expires_at: Optional[datetime] = None


class InsightListResponse(BaseModel):
    insights: list[InsightSchema]
    total: int


class InsightActionResponse(BaseModel):
    success: bool
    insight_id: str
    status: InsightStatus
