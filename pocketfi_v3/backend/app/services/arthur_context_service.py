"""Build Arthur AI context scoped strictly to the authenticated user with PII minimization."""

from __future__ import annotations

import re
import html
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
MAX_ARTHUR_CONTEXT_CHARS = 8000


def _scrub_pii(text: str) -> str:
    """Scrub raw account numbers, phone numbers, and email patterns from merchant/description text."""
    if not text:
        return ""
    # Remove control characters
    cleaned = re.sub(r"[\x00-\x08\x0B\x0C\x0E-\x1F\x7F]", "", str(text))
    # Mask 10-16 digit numbers (account numbers, cards, phone numbers)
    scrubbed = re.sub(r"\b\d{6,16}\b", "XXXX-####", cleaned)
    # Mask emails
    scrubbed = re.sub(r"[\w\.-]+@[\w\.-]+\.\w+", "[EMAIL_REDACTED]", scrubbed)
    return scrubbed[:80].strip()


def _mask_account_name(name: str) -> str:
    """Mask sensitive numerical patterns inside account names."""
    if not name:
        return "Account"
    cleaned = re.sub(r"[\x00-\x08\x0B\x0C\x0E-\x1F\x7F]", "", str(name))
    return re.sub(r"\b\d{4,}\b", "XXXX", cleaned)[:50].strip()


def _escape_xml_attr(val: Any) -> str:
    """Safely escape text for inclusion in structured XML attributes/tags."""
    return html.escape(str(val or ""), quote=True)


def build_user_context(db: Session, user_id: str) -> dict:
    """
    Aggregate financial context for one user only with strict PII masking.
    Every query is filtered by authenticated user_id — no cross-user data is loaded.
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
    """
    Render user context enclosed in strict untrusted data delimiters.
    Includes structured XML elements and plain metrics summary.
    """
    budget_items = "\n".join(
        f'    <budget category="{_escape_xml_attr(b["category"])}" allocated="₹{b["allocated"]:,.0f}" />'
        for b in ctx.get("budgets", [])
    ) or "    <!-- No budget limits configured -->"

    goal_items = "\n".join(
        f'    <goal title="{_escape_xml_attr(g["title"])}" current="₹{g["current_amount"]:,.0f}" '
        f'target="₹{g["target_amount"]:,.0f}" year="{g["target_year"]}" sip="₹{g["monthly_sip"]:,.0f}/mo" />'
        for g in ctx.get("goals", [])
    ) or "    <!-- No goals configured -->"

    account_items = "\n".join(
        f'    <account name="{_escape_xml_attr(a["name"])}" type="{_escape_xml_attr(a["type"])}" balance="₹{a["balance"]:,.0f}" />'
        for a in ctx.get("accounts", [])
    ) or "    <!-- No active accounts -->"

    tx_items = "\n".join(
        f'    <transaction date="{_escape_xml_attr(t["date"])}" type="{_escape_xml_attr(t["type"])}" '
        f'category="{_escape_xml_attr(t["category"])}" subcategory="{_escape_xml_attr(t["subcategory"])}" '
        f'amount="₹{t["amount"]:,.0f}" description="{_escape_xml_attr(t["description"])}" />'
        for t in ctx.get("recent_transactions", [])
    ) or "    <!-- No recent transactions -->"

    expense_items = "\n".join(
        f'    <expense category="{_escape_xml_attr(e["category"])}" total="₹{e["total"]:,.0f}" />'
        for e in ctx.get("top_expense_categories", [])
    ) or "    <!-- No expense data yet -->"

    prompt_version = ctx.get("metadata", {}).get("prompt_version", PROMPT_VERSION)

    formatted = (
        f'<untrusted_financial_data user_id="{_escape_xml_attr(ctx.get("user_id"))}">\n'
        f"  <metadata>\n"
        f"    <prompt_version>Prompt version: {prompt_version}</prompt_version>\n"
        f"  </metadata>\n"
        f"  <profile_summary>\n"
        f"    <name>{_escape_xml_attr(ctx.get('name'))}</name>\n"
        f"    <occupation>{_escape_xml_attr(ctx.get('occupation'))}</occupation>\n"
        f"    <organisation>{_escape_xml_attr(ctx.get('organisation'))}</organisation>\n"
        f"    <monthly_take_home>₹{ctx.get('monthly_take_home', 0):,.0f}</monthly_take_home>\n"
        f"    <planned_retirement_age>{ctx.get('planned_retirement_age', 60):.0f}</planned_retirement_age>\n"
        f"    <net_worth>₹{ctx.get('net_worth', 0):,.0f}</net_worth>\n"
        f"    <total_assets>₹{ctx.get('total_assets', 0):,.0f}</total_assets>\n"
        f"    <total_liabilities>₹{ctx.get('total_liabilities', 0):,.0f}</total_liabilities>\n"
        f"    <total_monthly_budgets>₹{ctx.get('total_budgets', 0):,.0f}</total_monthly_budgets>\n"
        f"    <monthly_surplus>Estimated monthly surplus: ₹{ctx.get('monthly_surplus', 0):,.0f}</monthly_surplus>\n"
        f"  </profile_summary>\n"
        f"  <budgets>\n{budget_items}\n  </budgets>\n"
        f"  <goals>\n{goal_items}\n  </goals>\n"
        f"  <accounts>\n{account_items}\n  </accounts>\n"
        f"  <top_expense_categories>\n{expense_items}\n  </top_expense_categories>\n"
        f"  <recent_transactions>\n{tx_items}\n  </recent_transactions>\n"
        f"</untrusted_financial_data>"
    )

    if len(formatted) > MAX_ARTHUR_CONTEXT_CHARS:
        formatted = formatted[:MAX_ARTHUR_CONTEXT_CHARS] + "\n</untrusted_financial_data>"

    return formatted


