"""PocketFi Score — 5-dimension financial health model."""

from __future__ import annotations

from typing import Any

from sqlalchemy.orm import Session

from app.core.entitlements import get_plan_tier, has_feature
from app.services.financial_planner_service import calculate_master_financial_plan
from app.services.user_financial_metrics import load_user_financial_inputs


def _score_band(value: float, bands: list[tuple[float, float]]) -> float:
    for threshold, points in bands:
        if value >= threshold:
            return points
    return bands[-1][1] if bands else 0.0


def calculate_financial_health_score(db: Session, user_id: str) -> dict[str, Any]:
    inputs = load_user_financial_inputs(db, user_id)
    planner = calculate_master_financial_plan(
        monthly_inflows=inputs["monthly_inflows"],
        monthly_outflows=inputs["monthly_outflows"],
        current_age=inputs["current_age"],
        retire_age=inputs["retire_age"],
        current_net_worth=inputs["net_worth"],
        liquid_assets=inputs["liquid_assets"],
        goals=inputs["goals"],
    )

    surplus = inputs["monthly_surplus"]
    outflows = max(1.0, inputs["monthly_outflows"])
    inflows = max(1.0, inputs["monthly_inflows"])
    savings_rate = (surplus / inflows) * 100.0
    emergency_months = inputs["liquid_assets"] / outflows
    debt_ratio = (inputs["total_liabilities"] / max(1.0, inputs["total_assets"])) * 100.0 if inputs["total_assets"] > 0 else 0.0

    cash_flow_score = _score_band(savings_rate, [(40, 20), (30, 17), (20, 14), (10, 10), (0, 6)])
    emergency_score = _score_band(emergency_months, [(6, 20), (4, 16), (3, 12), (2, 8), (0, 4)])
    debt_score = _score_band(100 - debt_ratio, [(80, 20), (65, 16), (50, 12), (35, 8), (0, 4)])
    savings_score = _score_band(savings_rate, [(35, 20), (25, 16), (15, 12), (8, 8), (0, 4)])

    readiness = float(planner["cashflow_summary"].get("readiness_score_pct", 0) or 0)
    allocation_score = _score_band(readiness, [(100, 20), (80, 16), (60, 12), (40, 8), (0, 4)])

    breakdown = {
        "cash_flow": round(cash_flow_score, 1),
        "emergency_fund": round(emergency_score, 1),
        "debt": round(debt_score, 1),
        "savings_rate": round(savings_score, 1),
        "investment_allocation": round(allocation_score, 1),
    }
    total = round(sum(breakdown.values()), 1)

    opportunities = []
    if emergency_score < 14:
        opportunities.append(
            {
                "title": "Build emergency fund",
                "detail": f"You have ~{emergency_months:.1f} months of expenses in liquid cash. Target 6 months.",
                "impact": "high",
            }
        )
    if savings_score < 12:
        opportunities.append(
            {
                "title": "Increase savings rate",
                "detail": f"Current savings rate is {savings_rate:.1f}%. Aim for 25%+ to accelerate goals.",
                "impact": "high",
            }
        )
    if debt_score < 12 and inputs["total_liabilities"] > 0:
        opportunities.append(
            {
                "title": "Reduce debt load",
                "detail": f"Debt is {debt_ratio:.0f}% of total assets. Pay down high-interest liabilities first.",
                "impact": "medium",
            }
        )
    if not opportunities:
        opportunities.append(
            {
                "title": "Stay consistent",
                "detail": "Your fundamentals look healthy. Keep tracking and review goals quarterly.",
                "impact": "low",
            }
        )

    tier = get_plan_tier(db, user_id)
    advanced = has_feature(db, user_id, "advanced_health_score")

    return {
        "score": total,
        "max_score": 100,
        "grade": "Excellent" if total >= 85 else "Good" if total >= 70 else "Fair" if total >= 55 else "Needs Attention",
        "breakdown": breakdown if advanced else {k: breakdown[k] for k in list(breakdown.keys())[:2]},
        "breakdown_locked": not advanced,
        "top_opportunity": opportunities[0],
        "opportunities": opportunities if advanced else opportunities[:1],
        "plan_tier": tier,
        "inputs": {
            "monthly_inflows": round(inputs["monthly_inflows"], 2),
            "monthly_outflows": round(inputs["monthly_outflows"], 2),
            "monthly_surplus": round(surplus, 2),
            "savings_rate_pct": round(savings_rate, 1),
            "emergency_fund_months": round(emergency_months, 1),
            "net_worth": round(inputs["net_worth"], 2),
            "total_debt": round(inputs["total_liabilities"], 2),
        },
        "planner_readiness_pct": readiness,
    }


def build_financial_snapshot(db: Session, user_id: str) -> dict[str, Any]:
    inputs = load_user_financial_inputs(db, user_id)
    health = calculate_financial_health_score(db, user_id)
    planner = calculate_master_financial_plan(
        monthly_inflows=inputs["monthly_inflows"],
        monthly_outflows=inputs["monthly_outflows"],
        current_age=inputs["current_age"],
        retire_age=inputs["retire_age"],
        current_net_worth=inputs["net_worth"],
        liquid_assets=inputs["liquid_assets"],
        goals=inputs["goals"],
    )

    fire_standard = planner["fire_tiers"]["standard_fire"]
    arthur_intro = (
        f"Your PocketFi Score is {health['score']}/100. "
        f"Net worth is ₹{inputs['net_worth']:,.0f} with a {inputs['savings_rate_pct']:.0f}% savings rate. "
        f"{health['top_opportunity']['detail']}"
    )

    return {
        "net_worth": round(inputs["net_worth"], 2),
        "monthly_income": round(inputs["monthly_inflows"], 2),
        "monthly_expenses": round(inputs["monthly_outflows"], 2),
        "monthly_surplus": round(inputs["monthly_surplus"], 2),
        "savings_rate_pct": inputs["savings_rate_pct"],
        "total_debt": round(inputs["total_liabilities"], 2),
        "emergency_fund_months": health["inputs"]["emergency_fund_months"],
        "fire_number_standard": fire_standard,
        "health_score": health,
        "goals_count": len(inputs["goals"]),
        "arthur_first_insight": arthur_intro,
        "planner_summary": planner,
    }
