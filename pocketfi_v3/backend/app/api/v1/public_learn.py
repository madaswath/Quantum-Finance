from fastapi import APIRouter, HTTPException, Request
from sqlalchemy.orm import Session
from fastapi import Depends

from app.core.database import get_db
from app.core.rate_limiter import check_rate_limit
from app.models.learning import LearningLesson, LearningQuizQuestion
from app.services.conversion_funnel_service import lesson_conversion_meta, TOOL_SLUG_MAP
from app.services.learning_service import seed_curriculum_if_needed

router = APIRouter(prefix="/public/learn", tags=["Public Learn"])


@router.get("/lessons")
def list_public_lessons(request: Request, db: Session = Depends(get_db)):
    exceeded, _, _, retry = check_rate_limit(request)
    if exceeded:
        raise HTTPException(status_code=429, detail="Rate limit exceeded", headers={"Retry-After": str(retry)})
    seed_curriculum_if_needed(db)
    rows = (
        db.query(LearningLesson)
        .filter(LearningLesson.is_published.is_(True))
        .order_by(LearningLesson.order_index.asc())
        .all()
    )
    return {
        "lessons": [
            {
                "slug": row.slug,
                "title": row.title,
                "category": row.category,
                "summary": row.summary,
                "difficulty": row.difficulty,
                **lesson_conversion_meta(row),
            }
            for row in rows
        ],
        "tools_index": TOOL_SLUG_MAP,
    }


@router.get("/lessons/{slug}")
def get_public_lesson(slug: str, request: Request, db: Session = Depends(get_db)):
    exceeded, _, _, retry = check_rate_limit(request)
    if exceeded:
        raise HTTPException(status_code=429, detail="Rate limit exceeded", headers={"Retry-After": str(retry)})
    seed_curriculum_if_needed(db)
    lesson = db.query(LearningLesson).filter(LearningLesson.slug == slug, LearningLesson.is_published.is_(True)).first()
    if not lesson:
        raise HTTPException(status_code=404, detail="Lesson not found")
    questions = db.query(LearningQuizQuestion).filter(LearningQuizQuestion.lesson_slug == slug).all()
    return {
        "slug": lesson.slug,
        "title": lesson.title,
        "category": lesson.category,
        "summary": lesson.summary,
        "content_md": lesson.content_md,
        "disclaimer": lesson.disclaimer,
        "quiz_count": len(questions),
        **lesson_conversion_meta(lesson),
    }
