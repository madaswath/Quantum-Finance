from fastapi import APIRouter, Depends

from app.dependencies import get_current_user, get_notification_service
from app.models import User
from app.schemas.notification import (
    ActivityTimelineResponse,
    NotificationActionResponse,
    NotificationListResponse,
    NotificationSummaryResponse,
)
from app.services.notification_service import NotificationService

router = APIRouter(prefix="/notifications", tags=["Notifications"])


@router.get("", response_model=NotificationListResponse)
async def list_notifications(
    current_user: User = Depends(get_current_user),
    service: NotificationService = Depends(get_notification_service),
):
    return await service.get_notifications(current_user)


@router.get("/summary", response_model=NotificationSummaryResponse)
async def notification_summary(
    current_user: User = Depends(get_current_user),
    service: NotificationService = Depends(get_notification_service),
):
    return await service.get_summary(current_user)


@router.get("/timeline", response_model=ActivityTimelineResponse)
async def activity_timeline(
    current_user: User = Depends(get_current_user),
    service: NotificationService = Depends(get_notification_service),
):
    return await service.get_timeline(current_user)


@router.post("/{notification_id}/read", response_model=NotificationActionResponse)
async def mark_notification_read(
    notification_id: str,
    current_user: User = Depends(get_current_user),
    service: NotificationService = Depends(get_notification_service),
):
    return await service.mark_read(current_user, notification_id)


@router.post("/{notification_id}/pin", response_model=NotificationActionResponse)
async def pin_notification(
    notification_id: str,
    current_user: User = Depends(get_current_user),
    service: NotificationService = Depends(get_notification_service),
):
    return await service.pin(current_user, notification_id)


@router.post("/{notification_id}/dismiss", response_model=NotificationActionResponse)
async def dismiss_notification(
    notification_id: str,
    current_user: User = Depends(get_current_user),
    service: NotificationService = Depends(get_notification_service),
):
    return await service.dismiss(current_user, notification_id)


@router.post("/{notification_id}/complete", response_model=NotificationActionResponse)
async def complete_notification(
    notification_id: str,
    current_user: User = Depends(get_current_user),
    service: NotificationService = Depends(get_notification_service),
):
    return await service.complete(current_user, notification_id)
