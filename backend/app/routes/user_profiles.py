from fastapi import APIRouter, Depends

from app.dependencies import get_current_user, get_user_profile_service
from app.models import User
from app.schemas.wallet import UserProfileResponse, UserProfileUpdate
from app.services.user_profile_service import UserProfileService

router = APIRouter(prefix="/user-profile", tags=["User Profiles"])


@router.get("", response_model=UserProfileResponse)
async def get_profile(
    current_user: User = Depends(get_current_user),
    service: UserProfileService = Depends(get_user_profile_service),
):
    return await service.get_profile(current_user)


@router.put("", response_model=UserProfileResponse)
async def update_profile(
    profile_data: UserProfileUpdate,
    current_user: User = Depends(get_current_user),
    service: UserProfileService = Depends(get_user_profile_service),
):
    return await service.update_profile(current_user, profile_data)
