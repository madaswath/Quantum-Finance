from fastapi import APIRouter, Depends, Query

from app.dependencies import get_current_user, get_insight_service
from app.models import User
from app.schemas.insight import InsightActionResponse, InsightListResponse
from app.services.insights.insight_service import InsightService

router = APIRouter(prefix="/insights", tags=["Insights"])


@router.get("", response_model=InsightListResponse)
async def list_insights(
    current_user: User = Depends(get_current_user),
    service: InsightService = Depends(get_insight_service),
):
    return await service.get_insights(current_user)


@router.get("/high-priority", response_model=InsightListResponse)
async def list_high_priority_insights(
    limit: int = Query(default=5, ge=1, le=20),
    current_user: User = Depends(get_current_user),
    service: InsightService = Depends(get_insight_service),
):
    return await service.get_high_priority(current_user, limit=limit)


@router.get("/history", response_model=InsightListResponse)
async def list_insight_history(
    current_user: User = Depends(get_current_user),
    service: InsightService = Depends(get_insight_service),
):
    return await service.get_history(current_user)


@router.post("/{insight_id}/dismiss", response_model=InsightActionResponse)
async def dismiss_insight(
    insight_id: str,
    current_user: User = Depends(get_current_user),
    service: InsightService = Depends(get_insight_service),
):
    return await service.dismiss(current_user, insight_id)


@router.post("/{insight_id}/complete", response_model=InsightActionResponse)
async def complete_insight(
    insight_id: str,
    current_user: User = Depends(get_current_user),
    service: InsightService = Depends(get_insight_service),
):
    return await service.complete(current_user, insight_id)
