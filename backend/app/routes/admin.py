from fastapi import APIRouter, Depends, HTTPException
from sqlalchemy.ext.asyncio import AsyncSession
from sqlalchemy.future import select
from sqlalchemy import func
from app.database import get_db
from app.models import User, UserProfile, SubscriptionPayment, LLMUsage
from app.routes.auth import get_current_user
from app.schemas import AdminFinanceResponse, AdminUserSummary
from decimal import Decimal

router = APIRouter(prefix="/admin", tags=["Company Data & Finance Management"])

@router.get("/company-finance", response_model=AdminFinanceResponse)
async def get_company_finance(
    current_user: User = Depends(get_current_user),
    db: AsyncSession = Depends(get_db)
):
    if current_user.email.lower() not in ["madaswath@gmail.com", "aswathramana@gmail.com"] and "admin" not in current_user.email.lower():
        raise HTTPException(status_code=403, detail="Forbidden: Administrative access required")
    
    # 1. Total Revenue
    rev_result = await db.execute(select(func.sum(SubscriptionPayment.amount)))
    total_revenue = rev_result.scalar() or Decimal("0.00")

    # 2. Total Wallet Balance
    wallet_result = await db.execute(select(func.sum(UserProfile.wallet_balance)))
    total_wallet_balance = wallet_result.scalar() or Decimal("0.00")

    # 3. Total LLM Cost and Tokens
    llm_result = await db.execute(select(func.sum(LLMUsage.cost), func.sum(LLMUsage.total_tokens)))
    llm_row = llm_result.first()
    total_llm_cost = Decimal("0.000000")
    total_tokens_used = 0
    if llm_row:
        total_llm_cost = llm_row[0] or Decimal("0.000000")
        total_tokens_used = llm_row[1] or 0

    # 4. User-by-user details
    users_query = await db.execute(select(User))
    users = users_query.scalars().all()
    
    user_summaries = []
    for u in users:
        prof_res = await db.execute(select(UserProfile).filter(UserProfile.user_id == u.id))
        prof = prof_res.scalars().first()
        tier = prof.subscription_tier if prof else "Free"
        w_bal = prof.wallet_balance if prof else Decimal("0.00")

        usage_res = await db.execute(
            select(func.sum(LLMUsage.total_tokens), func.sum(LLMUsage.cost))
            .filter(LLMUsage.user_id == u.id)
        )
        usage_row = usage_res.first()
        u_tokens = 0
        u_cost = Decimal("0.000000")
        if usage_row:
            u_tokens = usage_row[0] or 0
            u_cost = usage_row[1] or Decimal("0.000000")

        is_act = u.is_active if hasattr(u, "is_active") else True
        user_summaries.append(
            AdminUserSummary(
                email=u.email,
                subscription_tier=tier,
                wallet_balance=w_bal,
                total_tokens=u_tokens,
                total_llm_cost=u_cost,
                is_active=is_act
            )
        )

    return AdminFinanceResponse(
        total_revenue=total_revenue,
        total_wallet_balance=total_wallet_balance,
        total_llm_cost=total_llm_cost,
        total_tokens_used=total_tokens_used,
        users=user_summaries
    )

@router.put("/update-user-tier")
async def update_user_tier(
    email: str,
    tier: str,
    current_user: User = Depends(get_current_user),
    db: AsyncSession = Depends(get_db)
):
    if current_user.email.lower() not in ["madaswath@gmail.com", "aswathramana@gmail.com"] and "admin" not in current_user.email.lower():
        raise HTTPException(status_code=403, detail="Forbidden: Administrative access required")
        
    user_query = await db.execute(select(User).filter(User.email == email))
    target_user = user_query.scalars().first()
    if not target_user:
        raise HTTPException(status_code=404, detail="User not found")
        
    profile_query = await db.execute(select(UserProfile).filter(UserProfile.user_id == target_user.id))
    profile = profile_query.scalars().first()
    if not profile:
        profile = UserProfile(user_id=target_user.id, subscription_tier=tier)
        db.add(profile)
    else:
        profile.subscription_tier = tier
        
    await db.commit()
    return {"status": "success", "email": email, "subscription_tier": tier}

from app.routes.auth import get_password_hash
from app.schemas import AdminToggleUserStatusRequest, AdminResetPasswordRequest

@router.put("/toggle-user-status")
async def toggle_user_status(
    payload: AdminToggleUserStatusRequest,
    current_user: User = Depends(get_current_user),
    db: AsyncSession = Depends(get_db)
):
    if current_user.email.lower() not in ["madaswath@gmail.com", "aswathramana@gmail.com"] and "admin" not in current_user.email.lower():
        raise HTTPException(status_code=403, detail="Forbidden: Administrative access required")
        
    user_query = await db.execute(select(User).filter(User.email == payload.email.lower()))
    target_user = user_query.scalars().first()
    if not target_user:
        raise HTTPException(status_code=404, detail="User not found")
        
    target_user.is_active = payload.is_active
    await db.commit()
    return {"status": "success", "email": payload.email, "is_active": payload.is_active}

@router.post("/reset-user-password")
async def reset_user_password(
    payload: AdminResetPasswordRequest,
    current_user: User = Depends(get_current_user),
    db: AsyncSession = Depends(get_db)
):
    if current_user.email.lower() not in ["madaswath@gmail.com", "aswathramana@gmail.com"] and "admin" not in current_user.email.lower():
        raise HTTPException(status_code=403, detail="Forbidden: Administrative access required")
        
    user_query = await db.execute(select(User).filter(User.email == payload.email.lower()))
    target_user = user_query.scalars().first()
    if not target_user:
        raise HTTPException(status_code=404, detail="User not found")
        
    hashed_pw = get_password_hash(payload.new_password)
    target_user.hashed_password = hashed_pw
    await db.commit()
    return {"status": "success", "email": payload.email, "message": "Password reset successfully"}

