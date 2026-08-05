from decimal import Decimal
from typing import List, Literal, Optional

from pydantic import BaseModel

from app.schemas.common import MilestoneSchema


class NetWorthMatrixSchema(BaseModel):
    assets: Decimal
    liabilities: Decimal
    savings: Decimal


class BurnRateSchema(BaseModel):
    category: str
    amount: Decimal


class AdvisorRequest(BaseModel):
    net_worth_matrix: NetWorthMatrixSchema
    milestones: List[MilestoneSchema]
    burn_rates: List[BurnRateSchema]


class MilestoneViability(BaseModel):
    target: str
    is_viable: bool
    inflation_adjusted_cost: Decimal
    shortfall: Decimal
    advice: str


class Recommendation(BaseModel):
    title: str
    impact: Literal["High", "Medium", "Low"]
    financial_benefits: str
    action_plan: str


class ProjectionYear(BaseModel):
    year: int
    estimated_assets: Decimal
    estimated_liabilities: Decimal
    net_worth: Decimal


class AdvisorResponse(BaseModel):
    projection_years: List[ProjectionYear]
    milestone_viability: List[MilestoneViability]
    recommendations: List[Recommendation]
    inflation_impact_note: str


class ChatRequest(BaseModel):
    message: str


class ChatResponse(BaseModel):
    response: str
