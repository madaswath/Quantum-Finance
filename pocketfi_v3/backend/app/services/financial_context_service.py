"""Canonical financial context for Arthur — intelligence engine + minimized prompt surface."""

from __future__ import annotations

from typing import Any

from sqlalchemy.orm import Session

from app.services.arthur_context_service import (
    PROMPT_VERSION,
    build_user_context,
    format_context_for_prompt,
)
from app.services.financial_intelligence_engine import build_financial_intelligence


PURPOSE_CATEGORY_MAP: dict[str, list[str]] = {
    "arthur_chat": [
        "profile",
        "metrics",
        "health",
        "goals",
        "budgets",
        "recent_transactions",
        "insights",
        "actions",
    ],
    "affordability": ["profile", "metrics", "goals", "liquid_assets"],
    "budget_coaching": ["budgets", "recent_transactions", "insights", "actions"],
}


def build_canonical_financial_context(
    db: Session,
    user_id: str,
    *,
    purpose: str = "arthur_chat",
    include_transactions: bool = True,
) -> dict[str, Any]:
    """Merge legacy Arthur context with the Financial Intelligence Engine."""
    base = build_user_context(db, user_id)
    intelligence = build_financial_intelligence(db, user_id)

    allowed = PURPOSE_CATEGORY_MAP.get(purpose, PURPOSE_CATEGORY_MAP["arthur_chat"])
    if not include_transactions:
        base["recent_transactions"] = []
        allowed = [c for c in allowed if c != "recent_transactions"]

    base["financial_intelligence"] = {
        "facts": intelligence["facts"],
        "metrics": intelligence["metrics"],
        "needs_attention": intelligence["needs_attention"],
        "actions": intelligence["actions"],
        "insights": intelligence["insights"][:3],
    }
    base["fire_summary"] = {
        "fire_number": intelligence["metrics"]["fire_number"],
        "years_to_fire": intelligence["metrics"]["fire_years_to_target"],
        "monthly_investment_needed": intelligence["analysis"]["fire"].get("monthly_investment_needed"),
    }
    base["health_score"] = intelligence["metrics"]["health_score"]
    base["metadata"] = {
        **(base.get("metadata") or {}),
        "prompt_version": PROMPT_VERSION,
        "context_purpose": purpose,
        "context_categories": allowed,
        "data_categories_used": list(
            set((base.get("metadata") or {}).get("data_categories_used", []) + allowed)
        ),
    }
    return base


def format_intelligence_block(intelligence: dict[str, Any]) -> str:
    facts = intelligence.get("facts") or {}
    metrics = intelligence.get("metrics") or {}
    lines = [
        "  <intelligence_summary>",
        f"    <health_score>{metrics.get('health_score')}</health_score>",
        f"    <savings_rate_pct>{metrics.get('savings_rate_pct')}</savings_rate_pct>",
        f"    <emergency_fund_months>{metrics.get('emergency_fund_months')}</emergency_fund_months>",
        f"    <fire_number>{metrics.get('fire_number')}</fire_number>",
        f"    <years_to_fire>{metrics.get('fire_years_to_target')}</years_to_fire>",
        f"    <monthly_surplus>{facts.get('monthly_surplus')}</monthly_surplus>",
        "  </intelligence_summary>",
    ]
    for item in intelligence.get("needs_attention") or []:
        lines.append(
            f'    <attention type="{item.get("type")}">{item.get("title")}: {item.get("value")}</attention>'
        )
    for action in intelligence.get("actions") or []:
        lines.append(f'    <suggested_action>{action.get("title")}: {action.get("detail")}</suggested_action>')
    return "\n".join(lines)


def format_canonical_context_for_prompt(ctx: dict[str, Any]) -> str:
    """Arthur prompt context with intelligence layer prepended."""
    core = format_context_for_prompt(ctx)
    intel = ctx.get("financial_intelligence")
    if not intel:
        return core
    block = format_intelligence_block(intel)
    return core.replace(
        "</untrusted_financial_data>",
        f"{block}\n</untrusted_financial_data>",
    )
