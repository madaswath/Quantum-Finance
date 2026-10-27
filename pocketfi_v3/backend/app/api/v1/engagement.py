from typing import Optional, Dict, Any, List
from fastapi import APIRouter, Depends, HTTPException, Query, Body
from sqlalchemy.orm import Session

from app.core.database import get_db
from app.core.security import get_current_user
from app.services.engagement_service import (
    get_or_create_engagement_state,
    get_daily_quest,
    complete_daily_quest,
    get_or_generate_weekly_recap,
    review_weekly_recap,
    process_daily_checkin,
    submit_daily_trivia,
    submit_portfolio_call,
    get_dashboard_engagement,
    get_profile_tasks,
    claim_profile_task,
    _calculate_level,
    _engagement_progress_payload,
)
from app.models.engagement import XPLedgerEntry

router = APIRouter(prefix="/engagement", tags=["Habit Loop & Engagement"])


@router.get("/profile")
def get_engagement_profile(
    current_user: dict = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    """Retrieve user level, streak, XP, and milestone progress."""
    user_id = current_user["user_id"]
    state = get_or_create_engagement_state(db, user_id)
    lvl, title, base, next_target = _calculate_level(state.total_xp)

    return {
        "user_id": user_id,
        **_engagement_progress_payload(state),
    }


@router.get("/daily-quest")
def get_today_quest(
    current_user: dict = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    """Retrieve today's active 30-90 second habit quest."""
    user_id = current_user["user_id"]
    quest = get_daily_quest(db, user_id)
    return {
        "id": str(quest.id),
        "quest_date": str(quest.quest_date),
        "quest_type": quest.quest_type,
        "title": quest.title,
        "description": quest.description,
        "xp_reward": quest.xp_reward,
        "action_route": quest.action_route,
        "completed": quest.completed,
        "completed_at": quest.completed_at.isoformat() if quest.completed_at else None,
    }


@router.post("/daily-quest/{id}/complete")
def complete_quest(
    id: str,
    current_user: dict = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    """Complete habit quest, progress streak, and earn XP."""
    user_id = current_user["user_id"]
    return complete_daily_quest(db, user_id, id)


@router.get("/weekly-recap")
def get_weekly_money_date_recap(
    current_user: dict = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    """Retrieve 7-day Money Date recap."""
    user_id = current_user["user_id"]
    recap = get_or_generate_weekly_recap(db, user_id)

    import json
    summary = {}
    if recap.summary_json:
        try:
            summary = json.loads(recap.summary_json)
        except Exception:
            summary = recap.summary_json

    return {
        "id": str(recap.id),
        "week_start": str(recap.week_start_date),
        "week_end": str(recap.week_end_date),
        "is_reviewed": recap.is_reviewed,
        "reviewed_at": recap.reviewed_at.isoformat() if recap.reviewed_at else None,
        "summary": summary,
    }


@router.post("/weekly-recap/{id}/review")
def review_recap(
    id: str,
    current_user: dict = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    """Mark Money Date reviewed and award completion XP."""
    user_id = current_user["user_id"]
    return review_weekly_recap(db, user_id, id)


@router.get("/xp-history")
def get_xp_history(
    limit: int = Query(20, ge=1, le=100),
    current_user: dict = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    """Retrieve recent XP reward ledger entries."""
    user_id = current_user["user_id"]
    entries = (
        db.query(XPLedgerEntry)
        .filter(XPLedgerEntry.user_id == user_id)
        .order_by(XPLedgerEntry.created_at.desc())
        .limit(limit)
        .all()
    )

    items = []
    for e in entries:
        items.append({
            "id": str(e.id),
            "activity_type": e.activity_type,
            "xp_amount": e.xp_amount,
            "created_at": e.created_at.isoformat() if e.created_at else None,
        })
    return {"items": items}


@router.post("/daily-checkin")
def daily_checkin(
    current_user: dict = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    """Daily login: streak progress, financial tip, and trivia question."""
    return process_daily_checkin(db, current_user["user_id"])


@router.post("/daily-trivia/submit")
def daily_trivia_submit(
    payload: Dict[str, Any] = Body(...),
    current_user: dict = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    selected = payload.get("selected_index")
    if selected is None:
        raise HTTPException(status_code=400, detail="selected_index is required")
    try:
        selected_index = int(selected)
    except (TypeError, ValueError):
        raise HTTPException(status_code=400, detail="selected_index must be an integer")
    return submit_daily_trivia(db, current_user["user_id"], selected_index=selected_index)


@router.post("/daily-pulse/call")
def daily_pulse_call(
    payload: Dict[str, Any] = Body(...),
    current_user: dict = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    """Call today's net-worth move: up, down, or flat."""
    called = str(payload.get("direction") or "").strip().lower()
    result = submit_portfolio_call(db, current_user["user_id"], called)
    if result.get("status") == "error":
        raise HTTPException(status_code=400, detail=result.get("message") or "Invalid call")
    return result


@router.get("/dashboard-hub")
def dashboard_engagement_hub(
    current_user: dict = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    """Welcome, XP/credits progress, daily trivia, profile tasks, and plan cards."""
    from app.models.user import Profile

    profile = db.query(Profile).filter(Profile.user_id == current_user["user_id"]).first()
    name = profile.name if profile else None
    return get_dashboard_engagement(db, current_user["user_id"], user_name=name)


@router.get("/profile-tasks")
def list_profile_tasks(
    current_user: dict = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    return {"tasks": get_profile_tasks(db, current_user["user_id"])}


@router.post("/profile-tasks/{task_id}/claim")
def claim_task(
    task_id: str,
    current_user: dict = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    return claim_profile_task(db, current_user["user_id"], task_id)
