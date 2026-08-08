from decimal import Decimal
from uuid import UUID

from pydantic import BaseModel, Field


class ProviderConnectionStatus(BaseModel):
    connected: bool
    source: str
    message: str = ""


class PlatformProvidersResponse(BaseModel):
    groq: ProviderConnectionStatus
    gcp: ProviderConnectionStatus
    supabase: ProviderConnectionStatus


class UserEconomicsRow(BaseModel):
    user_id: UUID
    email: str
    subscription_tier: str
    ai_sessions: int = 0
    total_tokens: int = 0
    llm_cost_usd: float = 0.0
    llm_cost_inr: float = 0.0
    revenue_inr: float = 0.0
    storage_bytes: int = 0
    net_margin_inr: float = 0.0


class PlatformEconomicsResponse(BaseModel):
    usd_to_inr: float = 83.0
    total_revenue_inr: float
    actual_revenue_inr: float
    simulated_revenue_inr: float
    total_llm_cost_usd: float
    total_llm_cost_inr: float
    total_tokens: int
    total_ai_sessions: int
    database_bytes: int = 0
    providers: PlatformProvidersResponse
    users: list[UserEconomicsRow] = Field(default_factory=list)


class ResetLedgerResponse(BaseModel):
    status: str
    message: str
    user_email: str
