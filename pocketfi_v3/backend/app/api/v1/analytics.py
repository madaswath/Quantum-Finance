from datetime import datetime

from fastapi import APIRouter, Depends
from pydantic import BaseModel
from sqlalchemy.orm import Session

from app.core.database import get_db
from app.core.security import get_current_user
from app.models.user import SystemLog

router = APIRouter(prefix="/analytics", tags=["Analytics"])


class AnalyticsEvent(BaseModel):
    event: str
    properties: dict | None = None


@router.post("/events")
def track_event(
    payload: AnalyticsEvent,
    current_user: dict = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    db.add(
        SystemLog(
            user_id=current_user["user_id"],
            action=f"analytics:{payload.event}",
            details=str(payload.properties or {}),
        )
    )
    db.commit()
    return {"status": "ok", "received_at": datetime.utcnow().isoformat() + "Z"}
