from fastapi import APIRouter, Depends, Query

from app.dependencies import get_current_user, get_dashboard_service
from app.models import User
from app.schemas.dashboard import (
    DashboardBriefingResponse,
    DashboardSummaryResponse,
    DashboardTrendsResponse,
    DashboardWidgetsResponse,
    FinancialHealthResponse,
    MonthlySnapshotResponse,
)
from app.services.dashboard_service import DashboardService

router = APIRouter(prefix="/dashboard", tags=["Dashboard"])


@router.get("/summary", response_model=DashboardSummaryResponse)
async def get_dashboard_summary(
    current_user: User = Depends(get_current_user),
    service: DashboardService = Depends(get_dashboard_service),
):
    return await service.get_summary(current_user)


@router.get("/briefing", response_model=DashboardBriefingResponse)
async def get_dashboard_briefing(
    current_user: User = Depends(get_current_user),
    service: DashboardService = Depends(get_dashboard_service),
):
    return await service.get_briefing(current_user)


@router.get("/health", response_model=FinancialHealthResponse)
async def get_dashboard_health(
    current_user: User = Depends(get_current_user),
    service: DashboardService = Depends(get_dashboard_service),
):
    return await service.get_health(current_user)


@router.get("/trends", response_model=DashboardTrendsResponse)
async def get_dashboard_trends(
    months: int = Query(default=6, ge=3, le=24),
    current_user: User = Depends(get_current_user),
    service: DashboardService = Depends(get_dashboard_service),
):
    return await service.get_trends(current_user, months=months)


@router.get("/widgets", response_model=DashboardWidgetsResponse)
async def get_dashboard_widgets(
    current_user: User = Depends(get_current_user),
    service: DashboardService = Depends(get_dashboard_service),
):
    return await service.get_widgets(current_user)


@router.get("/monthly-review", response_model=MonthlySnapshotResponse)
async def get_dashboard_monthly_review(
    current_user: User = Depends(get_current_user),
    service: DashboardService = Depends(get_dashboard_service),
):
    return await service.get_monthly_review(current_user)
