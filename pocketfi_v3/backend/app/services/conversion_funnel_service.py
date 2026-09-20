"""Learn/tool → signup → seeded goals conversion helpers."""

from __future__ import annotations

from datetime import date
from typing import Any

from fastapi import HTTPException
from sqlalchemy.orm import Session

from app.models.finance import Goal
from app.models.learning import LearningLesson


TOOL_SLUG_MAP = {
    "fire-calculator": "/tools/fire-calculator",
    "sip-calculator": "/tools/sip-calculator",
    "financial-health-check": "/tools/financial-health-check",
    "emergency-fund-calculator": "/tools/emergency-fund-calculator",
    "goal-calculator": "/tools/goal-calculator",
}


def lesson_conversion_meta(lesson: LearningLesson) -> dict[str, Any]:
    tool = getattr(lesson, "linked_tool_slug", None) or ""
    intent = getattr(lesson, "signup_intent", None) or ""
    return {
        "linked_tool_slug": tool,
        "linked_tool_path": TOOL_SLUG_MAP.get(tool, f"/tools/{tool}" if tool else None),
        "signup_intent": intent,
        "cta_label": getattr(lesson, "conversion_cta", None) or "Create this plan in PocketFi",
    }


def seed_goal_from_intent(db: Session, user_id: str, intent: str, payload: dict[str, Any]) -> dict[str, Any]:
    """Initialize a goal after signup based on calculator/learn funnel intent."""
    intent_key = (intent or "").strip().lower()
    today = date.today()

    if intent_key in {"fire", "fire_calculator", "retirement"}:
        fire_number = float(payload.get("fire_number") or payload.get("target_amount") or 0)
        if fire_number <= 0:
            raise HTTPException(status_code=400, detail="fire_number required for FIRE intent")
        target_year = int(payload.get("target_year") or (today.year + int(payload.get("years_to_fire") or 20)))
        title = payload.get("title") or "Financial Independence (FIRE)"
        monthly_sip = float(payload.get("monthly_investment_needed") or payload.get("monthly_sip") or 0)
    elif intent_key in {"emergency_fund", "emergency-fund"}:
        fire_number = float(payload.get("target_amount") or payload.get("gap") or 0)
        target_year = today.year + 2
        title = "Emergency Fund"
        monthly_sip = float(payload.get("suggested_monthly_contribution") or 0)
    elif intent_key in {"goal", "goal_calculator"}:
        fire_number = float(payload.get("target_amount") or payload.get("future_target") or 0)
        target_year = int(payload.get("target_year") or (today.year + 5))
        title = payload.get("title") or "Personal Goal"
        monthly_sip = float(payload.get("required_monthly_sip") or 0)
    else:
        raise HTTPException(status_code=400, detail=f"Unsupported signup intent: {intent}")

    goal = Goal(
        user_id=user_id,
        title=str(title)[:120],
        target_amount=max(1.0, fire_number),
        current_amount=float(payload.get("current_amount") or 0),
        target_year=target_year,
        inflation_rate=float(payload.get("inflation_rate") or 6.0),
        monthly_sip=max(0.0, monthly_sip),
    )
    db.add(goal)
    db.commit()
    db.refresh(goal)
    return {"goal_id": str(goal.id), "title": goal.title, "intent": intent_key}
