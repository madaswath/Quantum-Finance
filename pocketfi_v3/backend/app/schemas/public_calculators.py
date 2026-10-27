from typing import Any, List, Literal

from pydantic import BaseModel, Field

from app.schemas.finance import FIRESimulationRequest, FIRESimulationResponse


class PublicCalculatorMeta(BaseModel):
    slug: str
    name: str
    description: str
    conversion_cta: str = "Create My Plan in PocketFi"


class SipCalculatorRequest(BaseModel):
    monthly_investment: float = Field(..., ge=0)
    expected_return_rate: float = Field(12.0, ge=0, le=40)
    investment_years: int = Field(15, ge=1, le=50)
    step_up_rate_pct: float = Field(0.0, ge=0, le=50)


class SipCalculatorResponse(BaseModel):
    total_invested: float
    estimated_corpus: float
    wealth_gained: float
    yearly_projection: List[dict[str, Any]]


class GoalCalculatorRequest(BaseModel):
    target_amount: float = Field(..., ge=0)
    current_amount: float = Field(0, ge=0)
    target_year: int = Field(..., ge=2026, le=2100)
    inflation_rate: float = Field(6.0, ge=0, le=20)
    expected_return_rate: float = Field(10.0, ge=0, le=30)


class GoalCalculatorResponse(BaseModel):
    future_target: float
    required_monthly_sip: float
    years_left: int
    on_track: bool


class EmiCalculatorRequest(BaseModel):
    principal: float = Field(..., ge=0)
    annual_interest_rate: float = Field(9.0, ge=0, le=30)
    tenure_months: int = Field(240, ge=1, le=600)


class EmiCalculatorResponse(BaseModel):
    emi: float
    total_payment: float
    total_interest: float


class EmergencyFundCalculatorRequest(BaseModel):
    monthly_expenses: float = Field(..., ge=0)
    target_months: float = Field(6.0, ge=1, le=24)
    current_liquid_savings: float = Field(0, ge=0)


class EmergencyFundCalculatorResponse(BaseModel):
    target_amount: float
    gap: float
    months_covered: float
    suggested_monthly_contribution: float


class PublicHealthCheckRequest(BaseModel):
    monthly_income: float = Field(..., ge=0)
    monthly_expenses: float = Field(..., ge=0)
    liquid_assets: float = Field(0, ge=0)
    total_debt: float = Field(0, ge=0)


class PublicHealthCheckResponse(BaseModel):
    score: float
    grade: str
    savings_rate_pct: float
    emergency_fund_months: float
    debt_ratio_pct: float
    top_opportunity: dict[str, Any]


class NetWorthCalculatorRequest(BaseModel):
    assets: float = Field(..., ge=0)
    liabilities: float = Field(0, ge=0)


class NetWorthCalculatorResponse(BaseModel):
    net_worth: float
    debt_ratio_pct: float


class AssetAllocationRequest(BaseModel):
    age: int = Field(30, ge=18, le=80)
    risk_profile: Literal["conservative", "moderate", "aggressive"] = "moderate"


class AssetAllocationResponse(BaseModel):
    equity_pct: float
    debt_pct: float
    gold_pct: float
    rationale: str


class PublicFireRequest(FIRESimulationRequest):
    pass


class PublicFireResponse(FIRESimulationResponse):
    conversion: dict[str, Any]
