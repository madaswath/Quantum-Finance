"""Build Arthur AI context scoped strictly to the authenticated user with PII minimization."""

from __future__ import annotations

import re
from typing import Dict, Any, List
from sqlalchemy import func
from sqlalchemy.orm import Session

from app.models.finance import Account, Asset, Budget, Goal, Liability, Transaction
from app.models.user import Profile

PROMPT_VERSION = "2026.09.1"

ARTHUR_DISCLAIMER = (
    "\n\n*This is educational guidance, not professional advice.*\n\n---\n"
    "**Disclaimer:** Arthur AI provides general financial education and personalized suggestions "
    "based solely on your PocketFi profile data. This is not legal, tax, or investment advice. "
    "Consult a qualified financial professional before making decisions."
)

MAX_RECENT_TRANSACTIONS = 15
MAX_BUDGET_LINES = 12
MAX_GOAL_LINES = 8
MAX_ACCOUNT_LINES = 10


def _scrub_pii(text: str) -> str:
    """Scrub raw account numbers, phone numbers, and email patterns from merchant/description text."""
    if not text:
        return ""
    # Mask 10-16 digit numbers (account numbers, cards, phone numbers)
    scrubbed = re.sub(r"\b\d{6,16}\b", "XXXX-####", text)
    # Mask emails
    scrubbed = re.sub(r"[\w\.-]+@[\w\.-]+\.\w+", "[EMAIL_REDACTED]", scrubbed)
    return scrubbed[:80]


def _mask_account_name(name: str) -> str:
    """Mask sensitive numerical patterns inside account names."""
    if not name:
        return "Account"
    return re.sub(r"\b\d{4,}\b", "XXXX", name)


def build_user_context(db: Session, user_id: str) -> dict:
    """
    Aggregate financial context for one user only with strict PII masking.
    Every query is filtered by user_id — no cross-user data is loaded.
    """
    prof = db.query(Profile).filter(Profile.user_id == user_id).first()

    total_assets = float(
        db.query(func.coalesce(func.sum(Asset.current_value), 0))
        .filter(Asset.user_id == user_id)
        .scalar()
        or 0
    )
    total_liabilities = float(
        db.query(func.coalesce(func.sum(Liability.outstanding_amount), 0))
        .filter(Liability.user_id == user_id)
        .scalar()
        or 0
    )
    total_budgets = float(
        db.query(func.coalesce(func.sum(Budget.allocated_amount), 0))
        .filter(Budget.user_id == user_id)
        .scalar()
        or 0
    )

    monthly_inflow = float(getattr(prof, "monthly_take_home", 0) or 0)
    monthly_surplus = max(0.0, monthly_inflow - total_budgets)

    budgets = (
        db.query(Budget)
        .filter(Budget.user_id == user_id)
        .order_by(Budget.allocated_amount.desc())
        .limit(MAX_BUDGET_LINES)
        .all()
    )
    goals = (
        db.query(Goal)
        .filter(Goal.user_id == user_id)
        .order_by(Goal.target_year.asc())
        .limit(MAX_GOAL_LINES)
        .all()
    )
    accounts = (
        db.query(Account)
        .filter(Account.user_id == user_id, Account.is_active.is_(True))
        .order_by(Account.balance.desc())
        .limit(MAX_ACCOUNT_LINES)
        .all()
    )
    transactions = (
        db.query(Transaction)
        .filter(Transaction.user_id == user_id)
        .order_by(Transaction.transaction_date.desc(), Transaction.created_at.desc())
        .limit(MAX_RECENT_TRANSACTIONS)
        .all()
    )

    top_expense_rows = (
        db.query(Transaction.category, func.sum(Transaction.amount).label("total"))
        .filter(Transaction.user_id == user_id, Transaction.type == "expense")
        .group_by(Transaction.category)
        .order_by(func.sum(Transaction.amount).desc())
        .limit(5)
        .all()
    )

    categories_used = []
    if budgets:
        categories_used.append("budgets")
    if goals:
        categories_used.append("goals")
    if accounts:
        categories_used.append("accounts")
    if transactions:
        categories_used.append("recent_transactions")
    if top_expense_rows:
        categories_used.append("top_expenses")

    return {
        "user_id": user_id,
        "name": getattr(prof, "name", None) or "User",
        "occupation": getattr(prof, "occupation", None) or "Not specified",
        "organisation": getattr(prof, "organisation", None) or "Not specified",
        "monthly_take_home": monthly_inflow,
        "planned_retirement_age": float(getattr(prof, "planned_retirement_age", 60) or 60),
        "currency": getattr(prof, "currency", "INR") or "INR",
        "total_assets": total_assets,
        "total_liabilities": total_liabilities,
        "net_worth": total_assets - total_liabilities,
        "total_budgets": total_budgets,
        "monthly_surplus": monthly_surplus,
        "budgets": [
            {"category": b.category, "allocated": float(b.allocated_amount or 0)} for b in budgets
        ],
        "goals": [
            {
                "title": g.title,
                "target_amount": float(g.target_amount or 0),
                "current_amount": float(g.current_amount or 0),
                "target_year": int(g.target_year or 0),
                "monthly_sip": float(g.monthly_sip or 0),
            }
            for g in goals
        ],
        "accounts": [
            {
                "name": _mask_account_name(a.name),
                "type": a.type,
                "balance": float(a.balance or 0),
            }
            for a in accounts
        ],
        "recent_transactions": [
            {
                "date": str(t.transaction_date),
                "type": t.type,
                "category": t.category,
                "subcategory": t.subcategory or "",
                "amount": float(t.amount or 0),
                "description": _scrub_pii(t.description or t.merchant or ""),
            }
            for t in transactions
        ],
        "top_expense_categories": [
            {"category": row.category, "total": float(row.total or 0)} for row in top_expense_rows
        ],
        "metadata": {
            "prompt_version": PROMPT_VERSION,
            "data_categories_used": categories_used,
        },
    }


def format_context_for_prompt(ctx: dict) -> str:
    """Render user context as sanitized plain text for the LLM system message."""
    budget_lines = "\n".join(
        f"  - {b['category']}: ₹{b['allocated']:,.0f}" for b in ctx.get("budgets", [])
    ) or "  - No budget limits configured"
    goal_lines = "\n".join(
        f"  - {g['title']}: ₹{g['current_amount']:,.0f} / ₹{g['target_amount']:,.0f} "
        f"(target {g['target_year']}, SIP ₹{g['monthly_sip']:,.0f}/mo)"
        for g in ctx.get("goals", [])
    ) or "  - No goals configured"
    account_lines = "\n".join(
        f"  - {a['name']} ({a['type']}): ₹{a['balance']:,.0f}" for a in ctx.get("accounts", [])
    ) or "  - No active accounts"
    tx_lines = "\n".join(
        f"  - {t['date']} | {t['type']} | {t['category']}"
        f"{(' / ' + t['subcategory']) if t['subcategory'] else ''}"
        f" | ₹{t['amount']:,.0f}"
        for t in ctx.get("recent_transactions", [])
    ) or "  - No recent transactions"
    expense_lines = "\n".join(
        f"  - {e['category']}: ₹{e['total']:,.0f}" for e in ctx.get("top_expense_categories", [])
    ) or "  - No expense data yet"

    return (
        f"Authenticated user_id: {ctx['user_id']}\n"
        f"Prompt version: {ctx.get('metadata', {}).get('prompt_version', PROMPT_VERSION)}\n"
        f"Name: {ctx['name']}\n"
        f"Occupation: {ctx['occupation']}\n"
        f"Organisation: {ctx['organisation']}\n"
        f"Monthly take-home: ₹{ctx['monthly_take_home']:,.0f}\n"
        f"Planned retirement age: {ctx['planned_retirement_age']:.0f}\n"
        f"Net worth: ₹{ctx['net_worth']:,.0f} "
        f"(assets ₹{ctx['total_assets']:,.0f}, liabilities ₹{ctx['total_liabilities']:,.0f})\n"
        f"Total monthly budgets: ₹{ctx['total_budgets']:,.0f}\n"
        f"Estimated monthly surplus: ₹{ctx['monthly_surplus']:,.0f}\n\n"
        f"Budget allocations:\n{budget_lines}\n\n"
        f"Financial goals:\n{goal_lines}\n\n"
        f"Active accounts:\n{account_lines}\n\n"
        f"Top expense categories (all time):\n{expense_lines}\n\n"
        f"Recent transactions:\n{tx_lines}"
    )

