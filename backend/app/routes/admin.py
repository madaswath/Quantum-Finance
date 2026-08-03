from fastapi import APIRouter, Depends, HTTPException, status
from sqlalchemy.ext.asyncio import AsyncSession
from sqlalchemy import select, func
from typing import List
from pydantic import BaseModel
from uuid import UUID

from app.database import get_db
from app.models import User, UserProfile, SupportTicket, LLMUsage, SubscriptionPayment
from app.routes.auth import get_current_user # To secure the routes

router = APIRouter()

# Schema definitions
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

# Helper to verify if current user is an admin
async def require_admin(current_user: User = Depends(get_current_user)):
    if not current_user.is_admin and current_user.email != "madaswath@gmail.com":
        raise HTTPException(status_code=403, detail="Admin privileges required")
    return current_user

@router.get("/metrics", response_model=AdminMetricsResponse)
async def get_admin_metrics(db: AsyncSession = Depends(get_db), admin: User = Depends(require_admin)):
    # 1. Total users
    res_users = await db.execute(select(func.count(User.id)))
    total_users = res_users.scalar() or 0

    # 2. Active users
    res_active = await db.execute(select(func.count(User.id)).filter(User.is_active == True))
    active_users = res_active.scalar() or 0

    # 3. Total revenue (simulate MRR based on Pro users * 299 INR or query subscription payments)
    res_payments = await db.execute(select(func.sum(SubscriptionPayment.amount)))
    actual_payments = float(res_payments.scalar() or 0.0)
    
    res_pro = await db.execute(select(func.count(UserProfile.id)).filter(UserProfile.subscription_tier == "Pro"))
    pro_users = res_pro.scalar() or 0
    simulated_revenue = pro_users * 299.0
    total_revenue = max(actual_payments, simulated_revenue)

    # 4. Total tickets
    res_tickets = await db.execute(select(func.count(SupportTicket.id)))
    total_tickets = res_tickets.scalar() or 0

    # 5. LLM Token Usage
    res_tokens = await db.execute(select(func.sum(LLMUsage.total_tokens)))
    llm_tokens = res_tokens.scalar() or 0

    # 6. LLM Cost
    res_cost = await db.execute(select(func.sum(LLMUsage.cost)))
    llm_cost = float(res_cost.scalar() or 0.0)

    return AdminMetricsResponse(
        total_users=total_users,
        active_users=active_users,
        total_revenue=total_revenue,
        total_tickets=total_tickets,
        llm_tokens=llm_tokens,
        llm_cost=llm_cost
    )

@router.get("/users", response_model=List[UserAdminResponse])
async def get_all_users(db: AsyncSession = Depends(get_db), admin: User = Depends(require_admin)):
    stmt = select(User, UserProfile.subscription_tier).join(UserProfile, isouter=True)
    result = await db.execute(stmt)
    users_list = []
    for row in result.all():
        u = row[0]
        tier = row[1] or "Free"
        users_list.append(UserAdminResponse(
            id=u.id,
            email=u.email,
            is_active=u.is_active,
            is_admin=u.is_admin,
            subscription_tier=tier
        ))
    return users_list

@router.put("/users/{user_id}")
async def update_user(user_id: UUID, payload: UserUpdatePayload, db: AsyncSession = Depends(get_db), admin: User = Depends(require_admin)):
    res = await db.execute(select(User).filter(User.id == user_id))
    user = res.scalars().first()
    if not user:
        raise HTTPException(status_code=404, detail="User not found")
        
    user.is_active = payload.is_active
    db.add(user)
    
    res_p = await db.execute(select(UserProfile).filter(UserProfile.user_id == user_id))
    profile = res_p.scalars().first()
    if profile:
        profile.subscription_tier = payload.subscription_tier
        db.add(profile)
        
    await db.commit()
    return {"status": "success", "message": "User controls updated successfully."}

@router.get("/tickets", response_model=List[TicketAdminResponse])
async def get_all_tickets(db: AsyncSession = Depends(get_db), admin: User = Depends(require_admin)):
    stmt = select(SupportTicket, User.email).join(User, isouter=True)
    result = await db.execute(stmt)
    tickets = []
    for row in result.all():
        t = row[0]
        email = row[1] or "unknown@pocketfi.in"
        tickets.append(TicketAdminResponse(
            id=t.id,
            user_email=email,
            subject=t.subject,
            category=t.category,
            message=t.message,
            status=t.status
        ))
    return tickets

@router.put("/tickets/{ticket_id}")
async def update_ticket_status(ticket_id: UUID, payload: TicketUpdatePayload, db: AsyncSession = Depends(get_db), admin: User = Depends(require_admin)):
    res = await db.execute(select(SupportTicket).filter(SupportTicket.id == ticket_id))
    ticket = res.scalars().first()
    if not ticket:
        raise HTTPException(status_code=404, detail="Ticket not found")
        
    ticket.status = payload.status
    db.add(ticket)
    await db.commit()
    return {"status": "success", "message": "Ticket status updated successfully."}
