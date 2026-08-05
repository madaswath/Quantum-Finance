from fastapi import APIRouter, Depends, HTTPException

from app.dependencies import get_advisor_service, get_current_user
from app.exceptions.advisor import AIServiceError
from app.exceptions.common import AppError
from app.models import User
from app.schemas.advisor import AdvisorRequest, AdvisorResponse, ChatRequest, ChatResponse
from app.services.advisor_service import AdvisorService

router = APIRouter(prefix="/advisor", tags=["Fiduciary AI Advisor"])


@router.post("/diagnostic", response_model=AdvisorResponse)
async def generate_fiduciary_diagnostic(
    payload: AdvisorRequest,
    current_user: User = Depends(get_current_user),
    service: AdvisorService = Depends(get_advisor_service),
):
    try:
        return await service.generate_fiduciary_diagnostic(current_user, payload)
    except AppError:
        raise
    except Exception as e:
        raise AIServiceError(f"AI diagnostic generation failed: {str(e)}")


@router.post("/chat", response_model=ChatResponse)
async def chat_with_fiduciary(
    payload: ChatRequest,
    current_user: User = Depends(get_current_user),
    service: AdvisorService = Depends(get_advisor_service),
):
    try:
        return await service.chat_with_fiduciary(current_user, payload)
    except AppError:
        raise
    except Exception as e:
        raise AIServiceError(f"AI chat response generation failed: {str(e)}")
