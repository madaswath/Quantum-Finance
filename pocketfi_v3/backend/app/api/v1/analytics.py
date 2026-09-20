from datetime import datetime

from fastapi import APIRouter, Depends, HTTPException, Request
from pydantic import BaseModel, Field
from sqlalchemy.orm import Session

from app.core.database import get_db
from app.core.rate_limiter import check_rate_limit
from app.core.security import get_current_user
from app.models.user import SystemLog

router = APIRouter(prefix="/analytics", tags=["Analytics"])

PRODUCT_FUNNEL_EVENTS = frozenset(
    {
        "signup_completed",
        "onboarding_completed",
        "transaction_created",
        "asset_created",
        "goal_created",
        "fire_calculated",
        "arthur_question_asked",
        "paywall_viewed",
        "checkout_started",
        "subscription_activated",
        "subscription_cancelled",
        "public_calculator_used",
        "learn_article_viewed",
        "tools_cta_clicked",
    }
)


class AnalyticsEvent(BaseModel):
    event: str
    properties: dict | None = None


class PublicAnalyticsEvent(BaseModel):
    event: str = Field(..., min_length=1, max_length=80)
    properties: dict | None = None
    anonymous_id: str | None = Field(None, max_length=64)


def _record_event(db: Session, *, user_id: str | None, event: str, properties: dict | None) -> None:
    if event not in PRODUCT_FUNNEL_EVENTS:
        raise HTTPException(status_code=400, detail=f"Unsupported analytics event: {event}")
    db.add(
        SystemLog(
            user_id=user_id or "anonymous",
            action=f"analytics:{event}",
            details=str(properties or {}),
        )
    )
    db.commit()


@router.post("/events")
def track_event(
    payload: AnalyticsEvent,
    current_user: dict = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    _record_event(db, user_id=current_user["user_id"], event=payload.event, properties=payload.properties)
    return {"status": "ok", "received_at": datetime.utcnow().isoformat() + "Z"}


@router.post("/public/events")
def track_public_event(payload: PublicAnalyticsEvent, request: Request, db: Session = Depends(get_db)):
    exceeded, _, _, retry_after = check_rate_limit(request)
    if exceeded:
        raise HTTPException(status_code=429, detail="Rate limit exceeded.", headers={"Retry-After": str(retry_after)})
    if payload.event not in {"public_calculator_used", "tools_cta_clicked", "learn_article_viewed"}:
        raise HTTPException(status_code=400, detail="Event not allowed for anonymous tracking.")
    anon = payload.anonymous_id or "anonymous"
    _record_event(db, user_id=f"anon:{anon}", event=payload.event, properties=payload.properties)
    return {"status": "ok", "received_at": datetime.utcnow().isoformat() + "Z"}
