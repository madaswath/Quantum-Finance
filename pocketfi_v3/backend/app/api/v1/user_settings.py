from fastapi import APIRouter, Depends
from sqlalchemy.orm import Session

from app.core.database import get_db
from app.core.security import get_current_user
from app.models.user import Profile
from app.schemas.notification_preferences import NotificationPreferencesPayload
from app.services.notification_preferences_service import (
    get_profile_notification_preferences,
    save_profile_notification_preferences,
)

router = APIRouter(prefix="/settings", tags=["User Settings"])


@router.get("/notification-preferences", response_model=NotificationPreferencesPayload)
def get_notification_preferences(
    current_user: dict = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    profile = db.query(Profile).filter(Profile.user_id == current_user["user_id"]).first()
    if not profile:
        return NotificationPreferencesPayload()
    return get_profile_notification_preferences(profile)


@router.put("/notification-preferences", response_model=NotificationPreferencesPayload)
def update_notification_preferences(
    payload: NotificationPreferencesPayload,
    current_user: dict = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    profile = db.query(Profile).filter(Profile.user_id == current_user["user_id"]).first()
    if not profile:
        return payload
    return save_profile_notification_preferences(db, profile, payload)
