"""Financial Intelligence Engine — facts → metrics → analysis → insights → actions."""

from __future__ import annotations

from datetime import date, timedelta
from typing import Any

from sqlalchemy import func
from sqlalchemy.orm import Session

from app.models.finance import Asset, Budget, Goal, Transaction
from app.services.financial_health_service import calculate_financial_health_score
from app.services.financial_planner_service import calculate_master_financial_plan
from app.services.fire_service import calculate_fire_metrics
from app.services.insight_service import build_proactive_insights
from app.services.snapshot_service import list_net_worth_history
from app.services.user_financial_metrics import load_user_financial_inputs
from app.schemas.finance import FIRESimulationRequest
from app.services.intelligence_contract import intelligence_item


def _portfolio_concentration(assets: list[Asset]) -> dict[str, Any] | None:
    totals: dict[str, float] = {}
    total_val = 0.0
    for asset in assets:
        val = float(asset.current_value or 0)
        if val <= 0:
            continue
        key = (asset.asset_class or "Other").strip() or "Other"
        totals[key] = totals.get(key, 0.0) + val
        total_val += val
    if total_val <= 0 or not totals:
        return None
    top_class, top_val = max(totals.items(), key=lambda x: x[1])
    pct = round((top_val / total_val) * 100, 1)
    if pct < 35:
        return None
    return {
        "top_class": top_class,
        "concentration_pct": pct,
        "total_portfolio_value": round(total_val, 2),
    }


def _net_worth_delta(db: Session, user_id: str, current_nw: float) -> dict[str, Any]:
    history = list_net_worth_history(db, user_id, limit=45)
    if len(history) < 2:
        return {"change_amount": 0.0, "change_pct": 0.0, "period_label": "this month", "drivers": []}

    latest = history[0]
    anchor = history[min(len(history) - 1, 30)]
    prev_nw = float(anchor.get("net_worth") or 0)
    change = round(current_nw - prev_nw, 2)
    change_pct = round((change / prev_nw) * 100, 1) if prev_nw else 0.0

    month_start = date.today().replace(day=1)
    investment_inflow = float(
        db.query(func.coalesce(func.sum(Transaction.amount), 0))
        .filter(
            Transaction.user_id == user_id,
            Transaction.type == "expense",
            Transaction.transaction_date >= month_start,
            Transaction.category.ilike("%invest%"),
        )
        .scalar()
        or 0
    )
    debt_paid = float(
        db.query(func.coalesce(func.sum(Transaction.amount), 0))
        .filter(
            Transaction.user_id == user_id,
            Transaction.type == "expense",
            Transaction.transaction_date >= month_start,
            Transaction.category.ilike("%loan%"),
        )
        .scalar()
        or 0
    )

    drivers: list[dict[str, Any]] = []
    if investment_inflow > 0:
        drivers.append(
            {
                "label": "Investments & savings",
                "amount": round(investment_inflow, 2),
                "source": "derived",
                "calculation": "sum(expense transactions in investment categories this month)",
            }
        )
    if debt_paid > 0:
        drivers.append(
            {
                "label": "Debt reduction",
                "amount": round(debt_paid, 2),
                "source": "derived",
                "calculation": "sum(expense transactions in loan/debt categories this month)",
            }
        )
    residual = change - sum(d["amount"] for d in drivers)
    if abs(residual) >= 1000:
        drivers.insert(
            0,
            {
                "label": "Market & other changes",
                "amount": round(residual, 2),
                "source": "derived",
                "calculation": "net_worth_delta minus categorized expense drivers (residual)",
                "confidence": 0.65,
            },
        )

    return {
        "change_amount": change,
        "change_pct": change_pct,
        "period_label": "vs ~30 days ago",
        "drivers": drivers[:4],
        "snapshot_date": latest.get("snapshot_date"),
    }


def _budget_attention(db: Session, user_id: str) -> list[dict[str, Any]]:
    today = date.today()
    month_start = today.replace(day=1)
    budgets = db.query(Budget).filter(Budget.user_id == user_id).all()
    alerts: list[dict[str, Any]] = []
    for budget in budgets:
        allocated = float(budget.allocated_amount or 0)
        if allocated <= 0:
            continue
        spent = float(
            db.query(func.coalesce(func.sum(Transaction.amount), 0))
            .filter(
                Transaction.user_id == user_id,
                Transaction.type == "expense",
                Transaction.category == budget.category,
                Transaction.transaction_date >= month_start,
            )
            .scalar()
            or 0
        )
        if spent > allocated * 1.05:
            over_pct = round(((spent - allocated) / allocated) * 100)
            alerts.append(
                {
                    "category": budget.category,
                    "allocated": round(allocated, 2),
                    "spent": round(spent, 2),
                    "over_pct": over_pct,
                    "severity": "warning" if over_pct < 25 else "critical",
                }
            )
    return sorted(alerts, key=lambda x: x["over_pct"], reverse=True)[:5]


def _next_best_actions(
    *,
    inputs: dict[str, Any],
    health: dict[str, Any],
    planner: dict[str, Any],
    budget_alerts: list[dict[str, Any]],
    concentration: dict[str, Any] | None,
) -> list[dict[str, Any]]:
    actions: list[dict[str, Any]] = []
    emergency_months = float(health["inputs"].get("emergency_fund_months") or 0)
    if emergency_months < 6:
        gap_months = max(0.0, 6 - emergency_months)
        monthly_add = round(gap_months * float(inputs["monthly_outflows"]) / 12, 0)
        actions.append(
            {
                "priority": 1,
                "title": "Top up emergency fund",
                "detail": f"Liquid reserves cover ~{emergency_months:.1f} months. Target 6 months.",
                "suggested_monthly_amount": monthly_add,
                "action_type": "increase_emergency_savings",
            }
        )

    if concentration:
        actions.append(
            {
                "priority": len(actions) + 1,
                "title": "Review portfolio concentration",
                "detail": (
                    f"{concentration['concentration_pct']:.0f}% of portfolio is in "
                    f"{concentration['top_class']}."
                ),
                "action_type": "review_allocation",
            }
        )

    for alert in budget_alerts[:2]:
        actions.append(
            {
                "priority": len(actions) + 1,
                "title": f"Review {alert['category']} budget",
                "detail": (
                    f"Spent ₹{alert['spent']:,.0f} of ₹{alert['allocated']:,.0f} "
                    f"({alert['over_pct']}% over)."
                ),
                "action_type": "budget_review",
                "category": alert["category"],
            }
        )

    surplus_diff = float(planner.get("cashflow_summary", {}).get("surplus_diff") or 0)
    if surplus_diff < 0:
        actions.append(
            {
                "priority": len(actions) + 1,
                "title": "Close goal funding gap",
                "detail": (
                    f"Monthly surplus is ₹{abs(surplus_diff):,.0f} short of required goal SIPs."
                ),
                "action_type": "increase_income_or_trim_expenses",
            }
        )

    behind_goals = [
        g for g in planner.get("processed_goals", []) if float(g.get("percentage_achieved") or 0) < 50
    ]
    if behind_goals:
        g = behind_goals[0]
        required = float(g.get("required_monthly_sip") or 0)
        actions.append(
            intelligence_item(
                item_type="increase_goal_sip",
                title=f"Boost SIP for {g.get('title')}",
                summary=f"Suggested monthly SIP: ₹{required:,.0f} to stay on pace.",
                source="derived",
                severity="warning",
                calculation="planner.required_monthly_sip vs current funding pace",
                evidence=[
                    {"label": "required_monthly_sip", "value": required},
                    {"label": "percentage_achieved", "value": g.get("percentage_achieved")},
                    {"label": "years_left", "value": g.get("years_left")},
                ],
                confidence=0.8,
                payload={
                    "priority": len(actions) + 1,
                    "action_type": "increase_goal_sip",
                    "goal_id": g.get("id"),
                    "detail": f"Suggested additional SIP: ₹{required:,.0f}/month.",
                },
            )
        )

    return actions[:5]


def build_financial_intelligence(db: Session, user_id: str) -> dict[str, Any]:
    """Single entry point for deterministic financial intelligence layers."""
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

    assets = db.query(Asset).filter(Asset.user_id == user_id).all()
    concentration = _portfolio_concentration(assets)
    budget_alerts = _budget_attention(db, user_id)
    nw_delta = _net_worth_delta(db, user_id, float(inputs["net_worth"]))

    fire_req = FIRESimulationRequest(
        current_age=inputs["current_age"],
        target_retirement_age=inputs["retire_age"],
        current_annual_expense=inputs["monthly_outflows"] * 12,
        current_portfolio_value=max(0.0, inputs["net_worth"]),
        monthly_investment=max(0.0, inputs["monthly_surplus"]),
    )
    fire = calculate_fire_metrics(fire_req)

    insights = build_proactive_insights(db, user_id)
    needs_attention: list[dict[str, Any]] = []

    ef_months = float(health["inputs"]["emergency_fund_months"])
    if ef_months < 6:
        needs_attention.append(
            intelligence_item(
                item_type="emergency_fund",
                title="Emergency fund",
                summary=f"Liquid reserves cover ~{ef_months:.1f} months of expenses.",
                severity="warning",
                source="fact",
                calculation="liquid_assets / monthly_outflows",
                evidence=[
                    {"label": "liquid_assets", "value": round(inputs["liquid_assets"], 2)},
                    {"label": "monthly_outflows", "value": round(inputs["monthly_outflows"], 2)},
                    {"label": "target_months", "value": 6},
                ],
                payload={"value": f"{ef_months:.1f} months", "target": "6 months"},
            )
        )
    if concentration:
        needs_attention.append(
            {
                "type": "concentration",
                "title": "Portfolio concentration",
                "value": f"{concentration['concentration_pct']}% in {concentration['top_class']}",
                "target": "Below 35% in one class",
                "severity": "info",
            }
        )
    for g in planner.get("processed_goals", []):
        if float(g.get("percentage_achieved") or 0) < 40 and int(g.get("years_left") or 99) <= 5:
            needs_attention.append(
                {
                    "type": "goal_risk",
                    "title": f"{g.get('title')} goal",
                    "value": f"{g.get('percentage_achieved')}% funded",
                    "target": "On-track pace",
                    "severity": "warning",
                }
            )
            break

    actions = _next_best_actions(
        inputs=inputs,
        health=health,
        planner=planner,
        budget_alerts=budget_alerts,
        concentration=concentration,
    )

    structured_insights = []
    for raw in insights:
        structured_insights.append(
            intelligence_item(
                item_type=str(raw.get("type") or "insight"),
                title=str(raw.get("title") or "Insight"),
                summary=str(raw.get("message") or ""),
                severity=str(raw.get("severity") or "info"),
                source="heuristic",
                confidence=0.75 if raw.get("premium") else 0.7,
            )
        )

    return {
        "facts": {
            "monthly_income": round(inputs["monthly_inflows"], 2),
            "monthly_expenses": round(inputs["monthly_outflows"], 2),
            "monthly_surplus": round(inputs["monthly_surplus"], 2),
            "net_worth": round(inputs["net_worth"], 2),
            "liquid_assets": round(inputs["liquid_assets"], 2),
            "total_debt": round(inputs["total_liabilities"], 2),
            "goal_count": len(inputs["goals"]),
        },
        "metrics": {
            "savings_rate_pct": round(inputs.get("savings_rate_pct") or 0, 1),
            "debt_ratio_pct": health["inputs"].get("total_debt", 0),
            "emergency_fund_months": health["inputs"]["emergency_fund_months"],
            "health_score": health["score"],
            "health_grade": health["grade"],
            "fire_years_to_target": fire.years_to_fire,
            "fire_number": fire.fire_number,
            "planner_readiness_pct": planner["cashflow_summary"]["readiness_score_pct"],
        },
        "analysis": {
            "fire": fire.model_dump(),
            "planner": planner,
            "health_breakdown": health.get("breakdown"),
            "portfolio_concentration": concentration,
            "net_worth_change": nw_delta,
            "budget_pressure": budget_alerts,
        },
        "insights": structured_insights,
        "insights_legacy": insights,
        "needs_attention": needs_attention,
        "actions": actions,
    }
