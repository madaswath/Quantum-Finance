from __future__ import annotations

import calendar
from collections import defaultdict
from datetime import date, datetime, timedelta
from typing import Any

from sqlalchemy.orm import Session

from app.models.finance import Account, Asset, Liability, Transaction, Goal
from app.models.user import Profile
from app.services.ingestion.recategorize_stored import recategorize_stored_transactions
from app.services.parser_service import normalize_transaction_category
from app.services.portfolio_aggregation_service import (
    category_for_asset_class,
    compute_portfolio_totals,
    is_account_represented,
    normalize_id,
)


def _shift_months(base: date, months: int) -> date:
    month_index = base.month - 1 + months
    year = base.year + month_index // 12
    month = month_index % 12 + 1
    day = min(base.day, calendar.monthrange(year, month)[1])
    return date(year, month, day)


def resolve_date_range(range_key: str) -> tuple[date, date]:
    today = date.today()
    key = (range_key or "ytd").strip().lower().replace(" ", "_")

    if key in {"this_month", "this-month"}:
        return today.replace(day=1), today
    if key in {"last_month", "last-month"}:
        first_this = today.replace(day=1)
        last_prev = first_this - timedelta(days=1)
        return last_prev.replace(day=1), last_prev
    if key == "3m":
        return _shift_months(today, -3), today
    if key == "6m":
        return _shift_months(today, -6), today
    if key == "12m":
        return _shift_months(today, -12), today
    if key == "ytd":
        return today.replace(month=1, day=1), today
    if key in {"custom", "all", "all_time"}:
        return date(2000, 1, 1), today
    return today.replace(month=1, day=1), today


def format_month_label(value: date) -> str:
    return f"{value.strftime('%b')} {str(value.year)[-2:]}"


def _month_sort_key(label: str) -> tuple[int, int]:
    try:
        parts = label.split()
        month_num = datetime.strptime(parts[0], "%b").month
        year = 2000 + int(parts[1])
        return year, month_num
    except (ValueError, IndexError):
        return 0, 0


def _category_for_asset_class(asset_class: str) -> str:
    cls_lower = (asset_class or "").lower()
    if any(k in cls_lower for k in ("stock", "equity", "fund", "share", "esop", "rsu")):
        return "Equity"
    if any(k in cls_lower for k in ("fd", "deposit", "rd", "ppf", "epf", "nps", "bond", "debt", "g-sec")):
        return "Debt"
    if any(k in cls_lower for k in ("property", "real estate", "land", "reit")):
        return "Real Estate"
    if any(k in cls_lower for k in ("gold", "silver", "commodity")):
        return "Commodities"
    if any(k in cls_lower for k in ("crypto", "bitcoin")):
        return "Crypto"
    return "Cash & Savings"


ASSET_CATEGORY_COLORS: dict[str, str] = {
    "Equity": "#3b82f6",
    "Debt": "#14b8a6",
    "Real Estate": "#f97316",
    "Commodities": "#eab308",
    "Crypto": "#a855f7",
    "Cash & Savings": "#8b5cf6",
}


def _category_for_asset_class(asset_class: str) -> str:
    return category_for_asset_class(asset_class)


def build_wealth_summary(db: Session, user_id: str) -> dict[str, Any]:
    assets = db.query(Asset).filter(Asset.user_id == user_id).all()
    liabilities = db.query(Liability).filter(Liability.user_id == user_id).all()
    accounts = db.query(Account).filter(Account.user_id == user_id).all()

    linked_account_ids = {normalize_id(a.held_in_account_id) for a in assets if a.held_in_account_id}
    asset_names = {a.name.lower() for a in assets}
    liability_names = {l.name.lower() for l in liabilities}

    asset_groups: dict[str, dict[str, Any]] = defaultdict(lambda: {"value": 0.0, "item_count": 0})
    liability_groups: dict[str, dict[str, Any]] = defaultdict(lambda: {"value": 0.0, "item_count": 0})
    asset_accounts: list[dict[str, Any]] = []
    liability_accounts: list[dict[str, Any]] = []

    for asset in assets:
        category = _category_for_asset_class(asset.asset_class)
        val = float(asset.current_value or 0)
        if val <= 0:
            continue
        asset_groups[category]["value"] += val
        asset_groups[category]["item_count"] += 1
        asset_accounts.append(
            {
                "name": asset.name,
                "value": round(val, 2),
                "subtitle": category,
            }
        )

    for acc in accounts:
        bal = float(acc.balance or 0)
        if is_account_represented(acc, linked_account_ids, asset_names, liability_names):
            continue
        if acc.type == "credit_card":
            if bal < 0 and acc.name.lower() not in liability_names:
                liability_accounts.append(
                    {
                        "name": acc.name,
                        "value": round(abs(bal), 2),
                        "subtitle": "Credit Card",
                    }
                )
            continue
        if bal <= 0:
            continue
        category = "Equity" if acc.type == "broker" else "Cash & Savings"
        asset_groups[category]["value"] += bal
        asset_groups[category]["item_count"] += 1
        asset_accounts.append(
            {
                "name": acc.name,
                "value": round(bal, 2),
                "subtitle": category,
            }
        )

    for liability in liabilities:
        val = float(liability.outstanding_amount or 0)
        if val <= 0:
            continue
        label = (liability.liability_type or "Other").strip() or "Other"
        liability_groups[label]["value"] += val
        liability_groups[label]["item_count"] += 1
        liability_accounts.append(
            {
                "name": liability.name,
                "value": round(val, 2),
                "subtitle": label,
            }
        )

    credit_card_accounts = []
    for acc in accounts:
        bal = float(acc.balance or 0)
        if acc.type == "credit_card" and acc.name.lower() not in liability_names and bal < 0:
            credit_card_accounts.append(abs(bal))

    if credit_card_accounts:
        liability_groups["Credit Card"]["value"] += sum(credit_card_accounts)
        liability_groups["Credit Card"]["item_count"] += len(credit_card_accounts)

    asset_accounts.sort(key=lambda item: item["value"], reverse=True)
    liability_accounts.sort(key=lambda item: item["value"], reverse=True)

    total_assets = sum(group["value"] for group in asset_groups.values())
    total_liabilities = sum(group["value"] for group in liability_groups.values())
    wealth_total = total_assets + total_liabilities
    assets_pct = round((total_assets / wealth_total) * 100) if wealth_total > 0 else 0
    liabilities_pct = 100 - assets_pct if wealth_total > 0 else 0

    asset_list = sorted(
        [
            {
                "name": name,
                "value": round(data["value"], 2),
                "color": ASSET_CATEGORY_COLORS.get(name, "#6366f1"),
                "item_count": data["item_count"],
            }
            for name, data in asset_groups.items()
            if data["value"] > 0
        ],
        key=lambda item: item["value"],
        reverse=True,
    )

    liability_list = sorted(
        [
            {
                "name": label if data["item_count"] <= 1 else f"{label} ×{data['item_count']}",
                "value": round(data["value"], 2),
                "item_count": data["item_count"],
            }
            for label, data in liability_groups.items()
            if data["value"] > 0
        ],
        key=lambda item: item["value"],
        reverse=True,
    )

    return {
        "total_assets": round(total_assets, 2),
        "total_liabilities": round(total_liabilities, 2),
        "assets_pct": assets_pct,
        "liabilities_pct": liabilities_pct,
        "asset_groups": asset_list,
        "liability_groups": liability_list,
        "asset_accounts": asset_accounts,
        "liability_accounts": liability_accounts,
        "asset_category_count": len(asset_list),
        "liability_type_count": len(liability_list),
    }


def build_goals_summary(db: Session, user_id: str) -> dict[str, Any]:
    goals = db.query(Goal).filter(Goal.user_id == user_id).order_by(Goal.target_year.asc()).all()
    current_year = date.today().year
    goal_items: list[dict[str, Any]] = []
    total_current = 0.0
    total_adjusted_target = 0.0
    total_monthly_sip = 0.0

    for goal in goals:
        years_left = max(1, int(goal.target_year) - current_year)
        adjusted_target = float(goal.target_amount) * (
            (1 + (float(goal.inflation_rate or 0) / 100.0)) ** years_left
        )
        current_amount = float(goal.current_amount or 0)
        progress_pct = min(100.0, (current_amount / max(1.0, adjusted_target)) * 100.0)
        monthly_sip = float(goal.monthly_sip or 0)

        total_current += current_amount
        total_adjusted_target += adjusted_target
        total_monthly_sip += monthly_sip

        goal_items.append(
            {
                "id": str(goal.id),
                "title": goal.title,
                "target_year": int(goal.target_year),
                "current_amount": round(current_amount, 2),
                "target_amount": round(float(goal.target_amount or 0), 2),
                "adjusted_target_amount": round(adjusted_target, 2),
                "progress_pct": round(progress_pct, 1),
                "monthly_sip": round(monthly_sip, 2),
                "years_left": years_left,
            }
        )

    overall_progress_pct = (
        min(100.0, (total_current / max(1.0, total_adjusted_target)) * 100.0)
        if total_adjusted_target > 0
        else 0.0
    )

    return {
        "goal_count": len(goal_items),
        "total_current": round(total_current, 2),
        "total_adjusted_target": round(total_adjusted_target, 2),
        "overall_progress_pct": round(overall_progress_pct, 1),
        "total_monthly_sip": round(total_monthly_sip, 2),
        "goals": goal_items,
    }


def calculate_portfolio_totals(db: Session, user_id: str) -> dict[str, float]:
    assets = db.query(Asset).filter(Asset.user_id == user_id).all()
    liabilities = db.query(Liability).filter(Liability.user_id == user_id).all()
    accounts = db.query(Account).filter(Account.user_id == user_id).all()
    return compute_portfolio_totals(accounts, assets, liabilities)


def build_dashboard_summary(db: Session, user_id: str, range_key: str = "ytd") -> dict[str, Any]:
    recategorize_stored_transactions(db, user_id)
    start_date, end_date = resolve_date_range(range_key)

    profile = db.query(Profile).filter(Profile.user_id == user_id).first()
    monthly_take_home = float(profile.monthly_take_home or 350000) if profile else 350000.0

    txs = (
        db.query(Transaction)
        .filter(
            Transaction.user_id == user_id,
            Transaction.transaction_date >= start_date,
            Transaction.transaction_date <= end_date,
            Transaction.type.in_(["income", "expense"]),
        )
        .order_by(Transaction.transaction_date.asc())
        .all()
    )

    accounts = db.query(Account).filter(Account.user_id == user_id).all()
    known_account_names = {a.name for a in accounts}
    account_name_by_id = {str(a.id): a.name for a in accounts}

    expense_cat: dict[str, float] = defaultdict(float)
    income_cat: dict[str, float] = defaultdict(float)
    monthly_trend: dict[str, dict[str, Any]] = defaultdict(
        lambda: {"income": 0.0, "expenses": 0.0, "categories": defaultdict(float)}
    )

    total_income = 0.0
    total_expenses = 0.0

    for tx in txs:
        amt = abs(float(tx.amount or 0))
        source_name = account_name_by_id.get(str(tx.account_id), "") if tx.account_id else ""
        cat, _ = normalize_transaction_category(
            category=tx.category,
            subcategory=tx.subcategory,
            merchant=tx.merchant,
            source=source_name,
            tx_type=tx.type,
            known_account_names=known_account_names,
        )

        month_label = format_month_label(tx.transaction_date)
        bucket = monthly_trend[month_label]

        if tx.type == "income":
            income_cat[cat] += amt
            total_income += amt
            bucket["income"] += amt
        elif tx.type == "expense":
            expense_cat[cat] += amt
            total_expenses += amt
            bucket["expenses"] += amt
            bucket["categories"][cat] += amt

    monthly_trend_list = []
    for month_label in sorted(monthly_trend.keys(), key=_month_sort_key):
        obj = monthly_trend[month_label]
        monthly_trend_list.append(
            {
                "month": month_label,
                "income": round(obj["income"], 2),
                "expenses": round(obj["expenses"], 2),
                "categories": {k: round(v, 2) for k, v in obj["categories"].items()},
            }
        )

    portfolio = calculate_portfolio_totals(db, user_id)
    wealth = build_wealth_summary(db, user_id)
    goals_summary = build_goals_summary(db, user_id)

    return {
        "range": range_key,
        "start_date": str(start_date),
        "end_date": str(end_date),
        "monthly_take_home": monthly_take_home,
        "total_income": round(total_income, 2),
        "total_expenses": round(total_expenses, 2),
        "expense_by_category": sorted(
            [{"name": k, "value": round(v, 2)} for k, v in expense_cat.items()],
            key=lambda item: item["value"],
            reverse=True,
        ),
        "income_by_category": sorted(
            [{"name": k, "value": round(v, 2)} for k, v in income_cat.items()],
            key=lambda item: item["value"],
            reverse=True,
        ),
        "monthly_trend": monthly_trend_list,
        "transaction_count": len(txs),
        "wealth_summary": wealth,
        "goals_summary": goals_summary,
        **portfolio,
    }


def build_dashboard_analytics(db: Session, user_id: str, range_key: str = "ytd") -> dict[str, Any]:
    """Progressive dashboard payload: trends, allocation, goals (no hero KPIs)."""
    summary = build_dashboard_summary(db, user_id, range_key)
    return {
        "range": summary["range"],
        "start_date": summary["start_date"],
        "end_date": summary["end_date"],
        "monthly_trend": summary["monthly_trend"],
        "expense_by_category": summary["expense_by_category"],
        "income_by_category": summary["income_by_category"],
        "wealth_summary": summary["wealth_summary"],
        "goals_summary": summary["goals_summary"],
    }
