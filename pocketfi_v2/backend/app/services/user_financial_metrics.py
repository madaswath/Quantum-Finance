"""Shared user-scoped financial metrics for dashboard, goals, health score, and snapshots."""

from __future__ import annotations

from datetime import date, datetime
from typing import Any

from sqlalchemy import func
from sqlalchemy.orm import Session

from app.models.finance import Account, Asset, Goal, Liability, Transaction, Budget
from app.models.user import Profile
from app.services.portfolio_aggregation_service import compute_portfolio_totals


def is_investment_category(category: str | None) -> bool:
    if not category:
        return False
    cat = category.strip().lower()
    investment_keywords = [
        "invest", "saving", "sip", "mutual fund", "stock", "equity", "share",
        "fd", "fixed deposit", "rd", "ppf", "epf", "nps", "gold", "crypto",
        "asset", "transfer", "provident", "real estate", "bonds"
    ]
    return any(k in cat for k in investment_keywords)


def age_from_dob(dob: str | None, fallback: int = 30) -> int:
    if not dob:
        return fallback
    try:
        birth = datetime.strptime(dob[:10], "%Y-%m-%d").date()
    except ValueError:
        return fallback
    today = date.today()
    age = today.year - birth.year
    if (today.month, today.day) < (birth.month, birth.day):
        age -= 1
    return max(18, age)


def load_user_financial_inputs(db: Session, user_id: str) -> dict[str, Any]:
    profile = db.query(Profile).filter(Profile.user_id == user_id).first()
    accounts = db.query(Account).filter(Account.user_id == user_id).all()
    assets = db.query(Asset).filter(Asset.user_id == user_id).all()
    liabilities = db.query(Liability).filter(Liability.user_id == user_id).all()
    goals = db.query(Goal).filter(Goal.user_id == user_id).all()
    budgets = db.query(Budget).filter(Budget.user_id == user_id).all()

    totals = compute_portfolio_totals(accounts, assets, liabilities)
    net_worth = float(totals.get("net_worth", 0) or 0)
    total_assets = float(totals.get("total_assets", 0) or 0)
    total_liabilities = float(totals.get("total_liabilities", 0) or 0)

    # 1. Primary Source: Allocated living expense budgets (excluding investments & savings)
    budget_living_expenses = sum(
        float(b.allocated_amount or 0.0)
        for b in budgets
        if not is_investment_category(b.category)
    )

    profile_take_home = float(profile.monthly_take_home or 0.0) if profile else 0.0

    # 2. Monthly Outflows (Living Expenses only — investments go to monthly surplus)
    if budget_living_expenses > 0:
        monthly_outflows = budget_living_expenses
    else:
        # Fallback: Monthly average of non-investment living expense transactions
        non_inv_txs = (
            db.query(Transaction)
            .filter(Transaction.user_id == user_id, Transaction.type == "expense")
            .all()
        )
        living_txs = [tx for tx in non_inv_txs if not is_investment_category(tx.category)]
        
        if living_txs:
            months_present = set(
                (tx.transaction_date.year, tx.transaction_date.month)
                for tx in living_txs
                if tx.transaction_date
            )
            total_living_spent = sum(float(tx.amount or 0.0) for tx in living_txs)
            monthly_outflows = round(total_living_spent / max(1, len(months_present)), 2)
        elif profile_take_home > 0:
            monthly_outflows = round(profile_take_home * 0.50, 2)
        else:
            monthly_outflows = 0.0

    # 3. Monthly Inflows
    if profile_take_home > 0:
        monthly_inflows = profile_take_home
    else:
        income_txs = (
            db.query(Transaction)
            .filter(Transaction.user_id == user_id, Transaction.type == "income")
            .all()
        )
        if income_txs:
            months_inc = set(
                (tx.transaction_date.year, tx.transaction_date.month)
                for tx in income_txs
                if tx.transaction_date
            )
            total_income = sum(float(tx.amount or 0.0) for tx in income_txs)
            monthly_inflows = round(total_income / max(1, len(months_inc)), 2)
        else:
            monthly_inflows = 350000.0

    liquid_assets = float(
        db.query(func.coalesce(func.sum(Account.balance), 0))
        .filter(
            Account.user_id == user_id,
            Account.type.in_(["bank", "cash", "wallet"]),
            Account.is_active.is_(True),
        )
        .scalar()
        or 0
    )

    current_age = age_from_dob(profile.dob if profile else None)
    retire_age = int(float(profile.planned_retirement_age or 60)) if profile else 60

    goals_list = [
        {
            "id": str(g.id),
            "title": g.title,
            "target_amount": float(g.target_amount),
            "current_amount": float(g.current_amount),
            "target_year": int(g.target_year),
            "inflation_rate": float(g.inflation_rate),
            "monthly_sip": float(g.monthly_sip or 0.0),
        }
        for g in goals
    ]

    return {
        "profile": profile,
        "monthly_inflows": monthly_inflows,
        "monthly_outflows": monthly_outflows,
        "monthly_surplus": max(0.0, monthly_inflows - monthly_outflows),
        "current_age": current_age,
        "retire_age": retire_age,
        "net_worth": net_worth,
        "total_assets": total_assets,
        "total_liabilities": total_liabilities,
        "liquid_assets": liquid_assets,
        "goals": goals_list,
        "savings_rate_pct": round(
            (max(0.0, monthly_inflows - monthly_outflows) / monthly_inflows * 100.0) if monthly_inflows > 0 else 0.0,
            1,
        ),
    }
