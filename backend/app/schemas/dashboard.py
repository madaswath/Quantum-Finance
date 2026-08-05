from decimal import Decimal
from typing import Literal, Optional

from pydantic import BaseModel


class ArthurInsightSchema(BaseModel):
    id: str
    title: str
    message: str
    severity: Literal["info", "warning", "success"] = "info"
    action_label: Optional[str] = None
    action_route: Optional[str] = None


class DashboardBriefingResponse(BaseModel):
    greeting: str
    user_name: str
    net_worth: Decimal
    net_worth_change_month: Decimal
    net_worth_change_direction: Literal["up", "down", "flat"]
    savings_rate: float
    primary_goal_name: Optional[str] = None
    primary_goal_progress: Optional[float] = None
    arthur_insight_count: int
    potential_monthly_savings: Decimal
    insights: list[ArthurInsightSchema]
    today_spent: Decimal
    remaining_budget: Decimal
