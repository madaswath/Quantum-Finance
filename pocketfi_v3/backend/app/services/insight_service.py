"""Rule-based proactive financial insights (no LLM cost)."""

from __future__ import annotations

from datetime import date, timedelta
from typing import Any

from sqlalchemy import func
from sqlalchemy.orm import Session

from app.core.entitlements import has_feature
from app.models.finance import Goal, Transaction
from app.services.financial_health_service import calculate_financial_health_score
from app.services.user_financial_metrics import load_user_financial_inputs


def build_proactive_insights(db: Session, user_id: str) -> list[dict[str, Any]]:
    if not has_feature(db, user_id, "proactive_insights"):
        inputs = load_user_financial_inputs(db, user_id)
        if inputs["monthly_surplus"] <= 0 and inputs["monthly_inflows"] > 0:
            return [
                {
                    "type": "cash_flow",
                    "title": "Spending exceeds income",
                    "message": "Your recorded expenses are higher than income. Review your ledger categories.",
                    "severity": "warning",
                    "premium": False,
                }
            ]
        return []

    insights: list[dict[str, Any]] = []
    inputs = load_user_financial_inputs(db, user_id)
    health = calculate_financial_health_score(db, user_id)

    if health["inputs"]["emergency_fund_months"] < 3:
        insights.append(
            {
                "type": "emergency_fund",
                "title": "Emergency fund below target",
                "message": (
                    f"Liquid reserves cover ~{health['inputs']['emergency_fund_months']:.1f} months of expenses. "
                    "Aim for at least 6 months."
                ),
                "severity": "warning",
                "premium": True,
            }
        )

    today = date.today()
    month_start = today.replace(day=1)
    prev_start = (month_start - timedelta(days=1)).replace(day=1)
    prev_end = month_start - timedelta(days=1)

    current_spend = float(
        db.query(func.coalesce(func.sum(Transaction.amount), 0))
        .filter(
            Transaction.user_id == user_id,
            Transaction.type == "expense",
            Transaction.transaction_date >= month_start,
        )
        .scalar()
        or 0
    )
    prev_spend = float(
        db.query(func.coalesce(func.sum(Transaction.amount), 0))
        .filter(
            Transaction.user_id == user_id,
            Transaction.type == "expense",
            Transaction.transaction_date >= prev_start,
            Transaction.transaction_date <= prev_end,
        )
        .scalar()
        or 0
    )

    if prev_spend > 0 and current_spend > prev_spend * 1.15:
        pct = round(((current_spend - prev_spend) / prev_spend) * 100)
        insights.append(
            {
                "type": "spending_spike",
                "title": "Spending above usual",
                "message": f"This month's spending is ~{pct}% higher than last month so far.",
                "severity": "info",
                "premium": True,
            }
        )

    goals = db.query(Goal).filter(Goal.user_id == user_id).all()
    for goal in goals:
        years_left = max(1, int(goal.target_year) - today.year)
        pct = min(100.0, (float(goal.current_amount) / max(1.0, float(goal.target_amount))) * 100.0)
        expected_pct = max(0.0, 100.0 - (years_left * 12))
        if pct + 15 < expected_pct:
            insights.append(
                {
                    "type": "goal_risk",
                    "title": f"{goal.title} is behind schedule",
                    "message": f"Progress is {pct:.0f}% vs expected pace. Consider increasing monthly SIP.",
                    "severity": "warning",
                    "premium": True,
                }
            )
            break

    if inputs["monthly_surplus"] > 0 and health["score"] >= 75:
        insights.append(
            {
                "type": "positive",
                "title": "Strong financial momentum",
                "message": (
                    f"Your savings rate is {inputs['savings_rate_pct']:.0f}% and PocketFi Score is "
                    f"{health['score']}/100. You're building wealth consistently."
                ),
                "severity": "success",
                "premium": True,
            }
        )

    return insights[:5]
