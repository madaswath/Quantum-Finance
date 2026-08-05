from fastapi import APIRouter, Depends

from app.dependencies import get_current_user, get_dashboard_service
from app.models import User
from app.schemas.dashboard import DashboardBriefingResponse
from app.services.dashboard_service import DashboardService

router = APIRouter(prefix="/dashboard", tags=["Dashboard"])


@router.get("/briefing", response_model=DashboardBriefingResponse)
async def get_dashboard_briefing(
    current_user: User = Depends(get_current_user),
    service: DashboardService = Depends(get_dashboard_service),
):
    return await service.get_briefing(current_user)
