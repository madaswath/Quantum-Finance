"""Public calculators — thin wrappers over existing PocketFi financial engines."""

from __future__ import annotations

from datetime import date
from typing import Any

from app.schemas.finance import FIRESimulationRequest
from app.schemas.public_calculators import (
    AssetAllocationRequest,
    AssetAllocationResponse,
    EmergencyFundCalculatorRequest,
    EmergencyFundCalculatorResponse,
    EmiCalculatorRequest,
    EmiCalculatorResponse,
    GoalCalculatorRequest,
    GoalCalculatorResponse,
    NetWorthCalculatorRequest,
    NetWorthCalculatorResponse,
    PublicFireRequest,
    PublicFireResponse,
    PublicHealthCheckRequest,
    PublicHealthCheckResponse,
    SipCalculatorRequest,
    SipCalculatorResponse,
)
from app.services.fire_service import calculate_fire_metrics


PUBLIC_CALCULATOR_CATALOG: list[dict[str, str]] = [
    {"slug": "fire-calculator", "name": "FIRE Calculator", "description": "Estimate your Financial Independence number and timeline."},
    {"slug": "sip-calculator", "name": "SIP Calculator", "description": "Project mutual fund SIP wealth with compounding."},
    {"slug": "step-up-sip-calculator", "name": "Step-up SIP Calculator", "description": "Model annual SIP increases for faster goal achievement."},
    {"slug": "goal-calculator", "name": "Goal Calculator", "description": "Required monthly SIP for inflation-adjusted goals."},
    {"slug": "emi-calculator", "name": "EMI Calculator", "description": "Loan EMI, total interest, and repayment schedule."},
    {"slug": "emergency-fund-calculator", "name": "Emergency Fund Calculator", "description": "How much safety net you need in liquid savings."},
    {"slug": "net-worth-calculator", "name": "Net Worth Calculator", "description": "Assets minus liabilities at a glance."},
    {"slug": "financial-health-check", "name": "Financial Health Check", "description": "Quick PocketFi Score-style health snapshot."},
    {"slug": "asset-allocation-calculator", "name": "Asset Allocation Calculator", "description": "Age and risk-based allocation guidance."},
    {"slug": "retirement-calculator", "name": "Retirement Calculator", "description": "Retirement corpus using the same FIRE engine as PocketFi app."},
]


def list_public_calculators() -> list[dict[str, str]]:
    return PUBLIC_CALCULATOR_CATALOG


def calculate_public_fire(payload: PublicFireRequest) -> PublicFireResponse:
    result = calculate_fire_metrics(FIRESimulationRequest.model_validate(payload.model_dump()))
    data = result.model_dump()
    data["conversion"] = {
        "headline": "Want PocketFi to track this automatically?",
        "cta": "Create My FIRE Plan",
        "signup_path": "/app/signup",
        "summary": {
            "fire_target": result.fire_number,
            "estimated_fire_age": payload.current_age + int(result.years_to_fire),
            "required_monthly_investment": result.monthly_investment_needed,
        },
    }
    return PublicFireResponse(**data)


def calculate_sip(payload: SipCalculatorRequest) -> SipCalculatorResponse:
    monthly_return = (payload.expected_return_rate / 100.0) / 12.0
    months = payload.investment_years * 12
    corpus = 0.0
    invested = 0.0
    sip = payload.monthly_investment
    step_up = payload.step_up_rate_pct / 100.0
    yearly: list[dict[str, Any]] = []

    for year in range(1, payload.investment_years + 1):
        for _ in range(12):
            corpus = (corpus * (1 + monthly_return)) + sip
            invested += sip
        yearly.append({"year": year, "corpus": round(corpus, 2), "invested": round(invested, 2)})
        if step_up > 0:
            sip *= 1 + step_up

    return SipCalculatorResponse(
        total_invested=round(invested, 2),
        estimated_corpus=round(corpus, 2),
        wealth_gained=round(corpus - invested, 2),
        yearly_projection=yearly,
    )


def calculate_goal(payload: GoalCalculatorRequest) -> GoalCalculatorResponse:
    years_left = max(1, int(payload.target_year) - date.today().year)
    inflation = payload.inflation_rate / 100.0
    exp_return = payload.expected_return_rate / 100.0
    future_target = payload.target_amount * ((1 + inflation) ** years_left)
    avail_fv = payload.current_amount * ((1 + exp_return) ** years_left)
    shortfall = max(0.0, future_target - avail_fv)
    monthly_return = exp_return / 12.0
    total_months = years_left * 12
    if monthly_return > 0 and total_months > 0:
        sip = (shortfall * monthly_return) / (((1 + monthly_return) ** total_months) - 1)
    else:
        sip = shortfall / max(1, total_months)
    pct = min(100.0, (payload.current_amount / max(1.0, payload.target_amount)) * 100.0)
    return GoalCalculatorResponse(
        future_target=round(future_target, 2),
        required_monthly_sip=round(max(0.0, sip), 2),
        years_left=years_left,
        on_track=pct >= max(0.0, 100 - years_left * 8),
    )


def calculate_emi(payload: EmiCalculatorRequest) -> EmiCalculatorResponse:
    r = (payload.annual_interest_rate / 100.0) / 12.0
    n = payload.tenure_months
    p = payload.principal
    if r <= 0:
        emi = p / n
    else:
        emi = p * r * ((1 + r) ** n) / (((1 + r) ** n) - 1)
    total = emi * n
    return EmiCalculatorResponse(
        emi=round(emi, 2),
        total_payment=round(total, 2),
        total_interest=round(total - p, 2),
    )


def calculate_emergency_fund(payload: EmergencyFundCalculatorRequest) -> EmergencyFundCalculatorResponse:
    target = payload.monthly_expenses * payload.target_months
    gap = max(0.0, target - payload.current_liquid_savings)
    months_covered = (
        payload.current_liquid_savings / payload.monthly_expenses if payload.monthly_expenses > 0 else 0.0
    )
    suggested = gap / 12.0 if gap > 0 else 0.0
    return EmergencyFundCalculatorResponse(
        target_amount=round(target, 2),
        gap=round(gap, 2),
        months_covered=round(months_covered, 1),
        suggested_monthly_contribution=round(suggested, 2),
    )


def calculate_public_health(payload: PublicHealthCheckRequest) -> PublicHealthCheckResponse:
    income = max(1.0, payload.monthly_income)
    surplus = max(0.0, payload.monthly_income - payload.monthly_expenses)
    savings_rate = (surplus / income) * 100.0
    emergency_months = payload.liquid_assets / max(1.0, payload.monthly_expenses)
    debt_ratio = (payload.total_debt / max(1.0, payload.liquid_assets + payload.total_debt)) * 100.0

    def band(val: float, bands: list[tuple[float, float]]) -> float:
        for threshold, pts in bands:
            if val >= threshold:
                return pts
        return bands[-1][1]

    score = (
        band(savings_rate, [(40, 25), (25, 20), (15, 15), (5, 10), (0, 5)])
        + band(emergency_months, [(6, 25), (4, 20), (3, 15), (1, 10), (0, 5)])
        + band(100 - debt_ratio, [(80, 25), (60, 20), (40, 15), (20, 10), (0, 5)])
        + band(savings_rate, [(30, 25), (20, 20), (10, 15), (5, 10), (0, 5)])
    )
    grade = "Excellent" if score >= 85 else "Good" if score >= 70 else "Fair" if score >= 55 else "Needs Attention"
    opportunity = {
        "title": "Build emergency fund",
        "detail": f"Cover {emergency_months:.1f} months today — aim for 6.",
    }
    if emergency_months >= 6 and savings_rate >= 25:
        opportunity = {"title": "Stay consistent", "detail": "Fundamentals look solid — track goals in PocketFi."}
    elif savings_rate < 15:
        opportunity = {"title": "Increase savings rate", "detail": f"Current rate is {savings_rate:.0f}%. Target 25%+."}

    return PublicHealthCheckResponse(
        score=round(score, 1),
        grade=grade,
        savings_rate_pct=round(savings_rate, 1),
        emergency_fund_months=round(emergency_months, 1),
        debt_ratio_pct=round(debt_ratio, 1),
        top_opportunity=opportunity,
    )


def calculate_net_worth(payload: NetWorthCalculatorRequest) -> NetWorthCalculatorResponse:
    nw = payload.assets - payload.liabilities
    debt_ratio = (payload.liabilities / max(1.0, payload.assets)) * 100.0 if payload.assets > 0 else 0.0
    return NetWorthCalculatorResponse(net_worth=round(nw, 2), debt_ratio_pct=round(debt_ratio, 1))


def calculate_asset_allocation(payload: AssetAllocationRequest) -> AssetAllocationResponse:
    profiles = {
        "conservative": (25, 65, 10, "Capital preservation with modest growth."),
        "moderate": (50, 40, 10, "Balanced growth and stability for long-term wealth."),
        "aggressive": (75, 15, 10, "Growth-oriented allocation for long horizons."),
    }
    eq, debt, gold, rationale = profiles[payload.risk_profile]
    age_adj = max(-15, min(15, (40 - payload.age)))
    eq = max(10, min(85, eq + age_adj))
    debt = max(10, 100 - eq - gold)
    return AssetAllocationResponse(
        equity_pct=float(eq),
        debt_pct=float(debt),
        gold_pct=float(gold),
        rationale=rationale,
    )
