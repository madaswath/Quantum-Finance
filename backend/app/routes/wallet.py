from fastapi import APIRouter, Depends

from app.dependencies import get_current_user, get_wallet_service
from app.models import User
from app.schemas.wallet import SubscriptionPurchaseRequest, UserProfileResponse, WalletCreditRequest
from app.services.wallet_service import WalletService

router = APIRouter(prefix="/wallet", tags=["Wallet & Subscriptions"])


@router.post("/credit", response_model=UserProfileResponse)
async def credit_wallet(
    payload: WalletCreditRequest,
    current_user: User = Depends(get_current_user),
    service: WalletService = Depends(get_wallet_service),
):
    return await service.credit_wallet(current_user, payload)


@router.post("/purchase-subscription", response_model=UserProfileResponse)
async def purchase_subscription(
    payload: SubscriptionPurchaseRequest,
    current_user: User = Depends(get_current_user),
    service: WalletService = Depends(get_wallet_service),
):
    return await service.purchase_subscription(current_user, payload)
