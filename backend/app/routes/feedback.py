from fastapi import APIRouter, Depends, status

from app.dependencies import get_current_user, get_support_service
from app.models import User
from app.schemas.support import FeedbackSubmitRequest
from app.services.support_service import SupportService

router = APIRouter(prefix="/feedback", tags=["Feedback & Support"])


@router.post("", status_code=status.HTTP_201_CREATED)
async def submit_feedback(
    request_data: FeedbackSubmitRequest,
    current_user: User = Depends(get_current_user),
    service: SupportService = Depends(get_support_service),
):
    return await service.submit_feedback(current_user, request_data)


@router.get("/tickets")
async def list_tickets(
    current_user: User = Depends(get_current_user),
    service: SupportService = Depends(get_support_service),
):
    return await service.list_tickets(current_user)
