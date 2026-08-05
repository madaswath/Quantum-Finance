from datetime import datetime
from decimal import Decimal
from typing import List, Literal, Optional
from uuid import UUID

from pydantic import BaseModel, Field

from app.schemas.common import MilestoneSchema


class UserProfileUpdate(BaseModel):
    name: Optional[str] = None
    age: Optional[int] = None
    income: Optional[Decimal] = None
    goals: Optional[List[MilestoneSchema]] = None
    is_premium: Optional[bool] = None
    is_onboarded: Optional[bool] = None
    subscription_tier: Optional[str] = None
    wallet_balance: Optional[Decimal] = None
    current_theme: Optional[str] = None
    layout_density: Optional[str] = None
    current_language: Optional[str] = None
    category_budgets: Optional[dict] = None
    starting_balances: Optional[dict] = None
    accounts: Optional[List[dict]] = None
    custom_categories: Optional[dict] = None


class UserProfileResponse(BaseModel):
    id: UUID
    user_id: UUID
    name: Optional[str] = None
    age: Optional[int] = None
    income: Optional[Decimal] = None
    goals: Optional[List[MilestoneSchema]] = None
    is_premium: bool = False
    is_onboarded: bool = False
    subscription_tier: str = "Free"
    wallet_balance: Decimal = Decimal("0.00")
    current_theme: str = "cyberpunk-slate"
    layout_density: str = "cozy"
    current_language: str = "en"
    category_budgets: Optional[dict] = None
    starting_balances: Optional[dict] = None
    accounts: Optional[List[dict]] = None
    custom_categories: Optional[dict] = None
    created_at: datetime

    class Config:
        from_attributes = True


class WalletCreditRequest(BaseModel):
    amount: Decimal = Field(..., gt=0)


class SubscriptionPurchaseRequest(BaseModel):
    tier: Literal["Plus", "Pro"]
