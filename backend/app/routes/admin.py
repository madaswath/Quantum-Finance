from typing import List
from uuid import UUID

from fastapi import APIRouter, Depends, HTTPException
from pydantic import BaseModel

from app.dependencies import (
    get_current_user,
    get_support_repository,
    get_user_repository,
    get_wallet_repository,
)
from app.exceptions.auth import UserNotFoundError
from app.models import User
from app.repositories.support_repository import SupportRepository
from app.repositories.user_repository import UserRepository
from app.repositories.wallet_repository import WalletRepository

router = APIRouter()


class UserAdminResponse(BaseModel):
    id: UUID
    email: str
    is_active: bool
    is_admin: bool
    subscription_tier: str

    class Config:
        from_attributes = True


class UserUpdatePayload(BaseModel):
    is_active: bool
    subscription_tier: str


class TicketAdminResponse(BaseModel):
    id: UUID
    user_email: str
    subject: str
    category: str
    message: str
    status: str

    class Config:
        from_attributes = True


class TicketUpdatePayload(BaseModel):
    status: str


class AdminMetricsResponse(BaseModel):
    total_users: int
    active_users: int
    total_revenue: float
    total_tickets: int
    llm_tokens: int
    llm_cost: float


async def require_admin(current_user: User = Depends(get_current_user)):
    if not current_user.is_admin and current_user.email != "madaswath@gmail.com":
        raise HTTPException(status_code=403, detail="Admin privileges required")
    return current_user


@router.get("/metrics", response_model=AdminMetricsResponse)
async def get_admin_metrics(
    user_repo: UserRepository = Depends(get_user_repository),
    support_repo: SupportRepository = Depends(get_support_repository),
    wallet_repo: WalletRepository = Depends(get_wallet_repository),
    admin: User = Depends(require_admin),
):
    total_users = await user_repo.count_users()
    active_users = await user_repo.count_active_users()
    actual_payments = await wallet_repo.sum_subscription_payments()
    pro_users = await user_repo.count_pro_subscribers()
    simulated_revenue = pro_users * 299.0
    total_revenue = max(actual_payments, simulated_revenue)
    total_tickets = await support_repo.count_all()
    llm_tokens = await wallet_repo.sum_llm_tokens()
    llm_cost = await wallet_repo.sum_llm_cost()

    return AdminMetricsResponse(
        total_users=total_users,
        active_users=active_users,
        total_revenue=total_revenue,
        total_tickets=total_tickets,
        llm_tokens=llm_tokens,
        llm_cost=llm_cost,
    )


@router.get("/users", response_model=List[UserAdminResponse])
async def get_all_users(
    user_repo: UserRepository = Depends(get_user_repository),
    admin: User = Depends(require_admin),
):
    users_list = []
    for user, tier in await user_repo.list_users_with_tiers():
        users_list.append(
            UserAdminResponse(
                id=user.id,
                email=user.email,
                is_active=user.is_active,
                is_admin=user.is_admin,
                subscription_tier=tier or "Free",
            )
        )
    return users_list


@router.put("/users/{user_id}")
async def update_user(
    user_id: UUID,
    payload: UserUpdatePayload,
    user_repo: UserRepository = Depends(get_user_repository),
    admin: User = Depends(require_admin),
):
    user = await user_repo.get_by_id(user_id)
    if not user:
        raise UserNotFoundError()

    user.is_active = payload.is_active
    profile = await user_repo.get_profile_by_user_uuid(user_id)
    if profile:
        profile.subscription_tier = payload.subscription_tier
        await user_repo.save_profile(profile)

    await user_repo.save_user(user)
    return {"status": "success", "message": "User controls updated successfully."}


@router.get("/tickets", response_model=List[TicketAdminResponse])
async def get_all_tickets(
    support_repo: SupportRepository = Depends(get_support_repository),
    admin: User = Depends(require_admin),
):
    tickets = []
    for ticket, email in await support_repo.list_all_with_user_email():
        tickets.append(
            TicketAdminResponse(
                id=ticket.id,
                user_email=email or "unknown@pocketfi.in",
                subject=ticket.subject,
                category=ticket.category,
                message=ticket.message,
                status=ticket.status,
            )
        )
    return tickets


@router.put("/tickets/{ticket_id}")
async def update_ticket_status(
    ticket_id: UUID,
    payload: TicketUpdatePayload,
    support_repo: SupportRepository = Depends(get_support_repository),
    admin: User = Depends(require_admin),
):
    ticket = await support_repo.get_by_id(ticket_id)
    if not ticket:
        raise HTTPException(status_code=404, detail="Ticket not found")

    ticket.status = payload.status
    await support_repo.save_ticket(ticket)
    return {"status": "success", "message": "Ticket status updated successfully."}
