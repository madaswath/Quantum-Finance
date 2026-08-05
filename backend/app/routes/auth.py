from datetime import timedelta

from fastapi import APIRouter, Depends, HTTPException, Response, status

from app.dependencies import get_auth_service, get_current_user
from app.models import User
from app.schemas.auth import LoginRequest, TokenResponse, UserCreate, UserResponse, VerifyOTPRequest
from app.services.auth_service import AuthService, get_password_hash, verify_password

router = APIRouter(prefix="/auth", tags=["Authentication"])


def _set_auth_cookies(response: Response, access_token: str, refresh_token: str) -> None:
    from app.config import settings

    access_token_expires = timedelta(minutes=settings.ACCESS_TOKEN_EXPIRE_MINUTES)
    refresh_token_expires = timedelta(days=settings.REFRESH_TOKEN_EXPIRE_DAYS)
    response.set_cookie(
        key="refresh_token",
        value=refresh_token,
        httponly=True,
        secure=True,
        samesite="strict",
        max_age=int(refresh_token_expires.total_seconds()),
    )
    response.set_cookie(
        key="access_token",
        value=access_token,
        httponly=True,
        secure=True,
        samesite="strict",
        max_age=int(access_token_expires.total_seconds()),
    )


def _token_response(response: Response, service: AuthService, user: User) -> TokenResponse:
    access_token, refresh_token = service.build_token_pair(user)
    _set_auth_cookies(response, access_token, refresh_token)
    return TokenResponse(
        access_token=access_token,
        refresh_token=refresh_token,
        user=user,
    )


@router.post("/register", response_model=UserResponse, status_code=status.HTTP_201_CREATED)
async def register_user(
    user_data: UserCreate,
    service: AuthService = Depends(get_auth_service),
):
    return await service.register_user(user_data)


@router.post("/verify-otp", response_model=TokenResponse)
async def verify_otp(
    payload: VerifyOTPRequest,
    response: Response,
    service: AuthService = Depends(get_auth_service),
):
    user = await service.verify_otp(payload)
    return _token_response(response, service, user)


@router.post("/login", response_model=TokenResponse)
async def login_user(
    login_data: LoginRequest,
    response: Response,
    service: AuthService = Depends(get_auth_service),
):
    user = await service.login_user(login_data)
    return _token_response(response, service, user)


@router.post("/google", response_model=TokenResponse)
async def google_login(
    payload: dict,
    response: Response,
    service: AuthService = Depends(get_auth_service),
):
    id_token_str = payload.get("id_token")
    if not id_token_str:
        raise HTTPException(status_code=400, detail="Google id_token is required")

    email = await service.verify_google_token(id_token_str, payload)
    user = await service.upsert_oauth_user(email)
    return _token_response(response, service, user)


@router.post("/apple", response_model=TokenResponse)
async def apple_login(
    payload: dict,
    response: Response,
    service: AuthService = Depends(get_auth_service),
):
    identity_token = payload.get("identity_token")
    if not identity_token:
        raise HTTPException(status_code=400, detail="Apple identity_token is required")

    email = payload.get("email") or "apple_user@gmail.com"
    user = await service.upsert_oauth_user(email)
    return _token_response(response, service, user)


@router.post("/logout")
async def logout_user(response: Response):
    response.delete_cookie("access_token", httponly=True, secure=True, samesite="strict")
    response.delete_cookie("refresh_token", httponly=True, secure=True, samesite="strict")
    return {"status": "success", "message": "Logged out successfully"}


__all__ = ["router", "get_current_user", "get_password_hash", "verify_password"]
