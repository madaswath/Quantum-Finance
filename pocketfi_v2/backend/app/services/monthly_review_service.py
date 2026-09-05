"""Premium monthly financial review (cached summary, no LLM)."""

from __future__ import annotations

from datetime import date

from sqlalchemy import func
from sqlalchemy.orm import Session

from app.core.entitlements import has_feature
from app.models.finance import Transaction
from app.services.financial_health_service import calculate_financial_health_score
from app.services.user_financial_metrics import load_user_financial_inputs


def build_monthly_review(db: Session, user_id: str, year: int, month: int) -> dict:
    if not has_feature(db, user_id, "monthly_review"):
        return {
            "locked": True,
            "message": "Monthly Financial Review is available on PocketFi Wealth.",
        }

    period_start = date(year, month, 1)
    if month == 12:
        period_end = date(year + 1, 1, 1)
    else:
        period_end = date(year, month + 1, 1)

    income = float(
        db.query(func.coalesce(func.sum(Transaction.amount), 0))
        .filter(
            Transaction.user_id == user_id,
            Transaction.type == "income",
            Transaction.transaction_date >= period_start,
            Transaction.transaction_date < period_end,
        )
        .scalar()
        or 0
    )
    expenses = float(
        db.query(func.coalesce(func.sum(Transaction.amount), 0))
        .filter(
            Transaction.user_id == user_id,
            Transaction.type == "expense",
            Transaction.transaction_date >= period_start,
            Transaction.transaction_date < period_end,
        )
        .scalar()
        or 0
    )

    inputs = load_user_financial_inputs(db, user_id)
    health = calculate_financial_health_score(db, user_id)
    savings = max(0.0, income - expenses)

    top_category_row = (
        db.query(Transaction.category, func.sum(Transaction.amount).label("total"))
        .filter(
            Transaction.user_id == user_id,
            Transaction.type == "expense",
            Transaction.transaction_date >= period_start,
            Transaction.transaction_date < period_end,
        )
        .group_by(Transaction.category)
        .order_by(func.sum(Transaction.amount).desc())
        .first()
    )

    return {
        "locked": False,
        "period": f"{year}-{month:02d}",
        "net_worth": round(inputs["net_worth"], 2),
        "income": round(income, 2),
        "expenses": round(expenses, 2),
        "savings": round(savings, 2),
        "savings_rate_pct": round((savings / income * 100.0) if income > 0 else 0.0, 1),
        "top_expense_category": top_category_row[0] if top_category_row else None,
        "health_score": health["score"],
        "arthur_summary": (
            f"In {period_start.strftime('%B %Y')}, you saved ₹{savings:,.0f} "
            f"with a PocketFi Score of {health['score']}/100."
        ),
    }
