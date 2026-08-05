from decimal import Decimal

from pydantic import BaseModel, Field


class FeedbackSubmitRequest(BaseModel):
    subject: str = Field(..., max_length=255)
    category: str = Field(..., max_length=100)
    message: str


class AdminUserSummary(BaseModel):
    email: str
    subscription_tier: str
    wallet_balance: Decimal
    total_tokens: int
    total_llm_cost: Decimal
    is_active: bool = True


class AdminFinanceResponse(BaseModel):
    total_revenue: Decimal
    total_wallet_balance: Decimal
    total_llm_cost: Decimal
    total_tokens_used: int
    users: list[AdminUserSummary]


class AdminToggleUserStatusRequest(BaseModel):
    email: str
    is_active: bool


class AdminResetPasswordRequest(BaseModel):
    email: str
    new_password: str
