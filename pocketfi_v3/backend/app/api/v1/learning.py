from typing import Optional, Dict, Any, List
from fastapi import APIRouter, Depends, HTTPException, Query, Body
from sqlalchemy.orm import Session

from app.core.database import get_db
from app.core.security import get_current_user
from app.services.learning_service import (
    list_lessons,
    get_lesson_by_slug,
    submit_lesson_quiz,
)

router = APIRouter(prefix="/learning", tags=["Financial Education & Trivia"])


@router.get("/lessons")
def get_lessons(
    current_user: dict = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    """List financial learning guides with user completion progress."""
    user_id = current_user["user_id"]
    return {"lessons": list_lessons(db, user_id)}


@router.get("/lessons/{slug}")
def get_lesson(
    slug: str,
    current_user: dict = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    """Retrieve full lesson guide, disclaimer, and associated quiz questions."""
    user_id = current_user["user_id"]
    lesson = get_lesson_by_slug(db, slug, user_id)
    if not lesson:
        raise HTTPException(status_code=404, detail="Lesson not found")
    return lesson


@router.post("/lessons/{slug}/submit")
def submit_quiz(
    slug: str,
    payload: Dict[str, Any] = Body(...),
    current_user: dict = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    """Submit quiz answers, get explanations, and claim completion XP."""
    user_id = current_user["user_id"]
    answers = payload.get("answers", [])
    if not isinstance(answers, list):
        raise HTTPException(status_code=400, detail="Invalid answers payload: expected array of integers")

    return submit_lesson_quiz(
        db=db,
        user_id=user_id,
        slug=slug,
        selected_options=answers,
    )
