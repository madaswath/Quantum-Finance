from typing import List, Literal

from fastapi import APIRouter, Depends, HTTPException
from pydantic import BaseModel
from sqlalchemy.orm import Session
from sqlalchemy import func

from app.core.admin_auth import check_admin
from app.core.database import get_db
from app.core.security import get_current_user
from app.models.user import Profile, SystemLog, DeletedEmail, SupportTicket
from app.models.finance import Transaction, Account
from app.schemas.user import ProfileResponse
from app.services.user_data_service import (
    resolve_profile_by_identifier,
    purge_user_financial_data,
    reset_user_data,
)
from app.services.admin_billing_service import (
    admin_update_user_plan,
    build_company_overview,
    list_admin_payments,
    list_admin_user_billing,
)
from app.services.billing_pricing_service import (
    get_or_create_pricing_config,
    pricing_config_payload,
    update_pricing_config,
    update_user_pricing_override,
    user_pricing_payload,
)
from app.models.billing import UserPricingOverride
from app.services.admin_insights_service import build_admin_company_insights

router = APIRouter(prefix="/admin", tags=["Admin Console"])


class AdminPlanUpdateRequest(BaseModel):
    action: Literal["grant_wealth", "revoke_wealth", "set_free", "grant_trial"]
    plan_id: str | None = "wealth_annual"
    note: str | None = None


class AdminPricingConfigRequest(BaseModel):
    wealth_monthly_inr: float | None = None
    wealth_annual_inr: float | None = None
    founder_annual_inr: float | None = None
    founder_lifetime_inr: float | None = None


class AdminUserPricingRequest(BaseModel):
    wealth_monthly_inr: float | None = None
    wealth_annual_inr: float | None = None
    founder_annual_inr: float | None = None
    founder_lifetime_inr: float | None = None
    note: str | None = None

@router.get("/users", response_model=List[ProfileResponse])
def list_all_users(
    current_user: dict = Depends(get_current_user),
    db: Session = Depends(get_db)
):
    check_admin(current_user)
    users = db.query(Profile).order_by(Profile.created_at.desc()).all()
    return users

@router.post("/users/{target_user_id}/reset-data")
def reset_user_data_admin(
    target_user_id: str,
    current_user: dict = Depends(get_current_user),
    db: Session = Depends(get_db)
):
    check_admin(current_user)
    result = reset_user_data(db, target_user_id)

    log = SystemLog(
        user_id=current_user["user_id"],
        action="ADMIN_RESET_USER_DATA",
        details=f"Admin reset data for user_id={result['target_user_id']} email={result['target_email']}",
    )
    db.add(log)
    db.commit()

    return result

@router.delete("/users/{target_user_id}")
def delete_user_profile_admin(
    target_user_id: str,
    current_user: dict = Depends(get_current_user),
    db: Session = Depends(get_db)
):
    check_admin(current_user)

    profile = resolve_profile_by_identifier(db, target_user_id)
    user_id = profile.user_id
    clean_email = profile.email.lower().strip()

    purge_user_financial_data(db, user_id)
    db.query(SupportTicket).filter(SupportTicket.user_id == user_id).delete(synchronize_session=False)
    db.query(Profile).filter(Profile.user_id == user_id).delete(synchronize_session=False)

    if not db.query(DeletedEmail).filter(DeletedEmail.email == clean_email).first():
        db.add(DeletedEmail(email=clean_email))

    log = SystemLog(
        user_id=current_user["user_id"],
        action="ADMIN_DELETE_USER",
        details=f"Admin deleted user_id={user_id} email={clean_email}",
    )
    db.add(log)
    db.commit()

    return {
        "status": "success",
        "message": f"User profile and all associated data for '{profile.name}' ({clean_email}) deleted successfully.",
        "target_user_id": user_id,
    }

@router.get("/health")
def system_health(
    current_user: dict = Depends(get_current_user),
    db: Session = Depends(get_db)
):
    check_admin(current_user)
    
    total_users = db.query(Profile).count()
    total_txs = db.query(Transaction).count()
    total_accs = db.query(Account).count()

    return {
        "status": "HEALTHY",
        "service": "PocketFi API",
        "total_users": total_users,
        "total_transactions": total_txs,
        "total_accounts": total_accs,
        "database": "PostgreSQL Operational"
    }

@router.post("/seed-demo-data")
def seed_demo_data(
    current_user: dict = Depends(get_current_user),
    db: Session = Depends(get_db)
):
    check_admin(current_user)
    user_id = current_user["user_id"]

    acc1 = Account(user_id=user_id, name="HDFC Salary Account", type="bank", balance=450000.00)
    acc2 = Account(user_id=user_id, name="ICICI Savings Account", type="bank", balance=1370500.00)
    acc3 = Account(user_id=user_id, name="Credit Card (Regalia)", type="credit_card", balance=-45000.00)
    db.add_all([acc1, acc2, acc3])
    db.commit()

    return {"message": "Demo financial accounts seeded successfully", "status": "success"}


@router.get("/billing/overview")
def admin_billing_overview(
    current_user: dict = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    check_admin(current_user)
    return build_company_overview(db)


@router.get("/billing/payments")
def admin_billing_payments(
    limit: int = 100,
    current_user: dict = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    check_admin(current_user)
    return {"payments": list_admin_payments(db, limit=limit)}


@router.get("/billing/users")
def admin_billing_users(
    current_user: dict = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    check_admin(current_user)
    return {"users": list_admin_user_billing(db)}


@router.post("/billing/users/{target_user_id}/plan")
def admin_set_user_plan(
    target_user_id: str,
    payload: AdminPlanUpdateRequest,
    current_user: dict = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    check_admin(current_user)
    try:
        return admin_update_user_plan(
            db,
            target_user_id=target_user_id,
            action=payload.action,
            plan_id=payload.plan_id,
            admin_user_id=current_user["user_id"],
            note=payload.note,
        )
    except ValueError as exc:
        raise HTTPException(status_code=400, detail=str(exc)) from exc


@router.post("/billing/insights")
async def admin_billing_insights(
    current_user: dict = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    check_admin(current_user)
    return await build_admin_company_insights(db, current_user["user_id"])


@router.get("/billing/pricing")
def admin_get_billing_pricing(
    current_user: dict = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    check_admin(current_user)
    row = get_or_create_pricing_config(db)
    return {
        "config": pricing_config_payload(row),
        "catalog": {
            "wealth_monthly_inr": 299,
            "wealth_annual_inr": 2499,
            "founder_annual_inr": 1499,
            "founder_lifetime_inr": 6999,
        },
    }


@router.put("/billing/pricing")
def admin_update_billing_pricing(
    payload: AdminPricingConfigRequest,
    current_user: dict = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    check_admin(current_user)
    row = update_pricing_config(
        db,
        admin_user_id=current_user["user_id"],
        wealth_monthly_inr=payload.wealth_monthly_inr,
        wealth_annual_inr=payload.wealth_annual_inr,
        founder_annual_inr=payload.founder_annual_inr,
        founder_lifetime_inr=payload.founder_lifetime_inr,
    )
    log = SystemLog(
        user_id=current_user["user_id"],
        action="ADMIN_PRICING_UPDATE",
        details=(
            f"monthly={payload.wealth_monthly_inr} annual={payload.wealth_annual_inr} "
            f"founder_annual={payload.founder_annual_inr} founder_lifetime={payload.founder_lifetime_inr}"
        ),
    )
    db.add(log)
    db.commit()
    return {"status": "ok", "config": pricing_config_payload(row)}


@router.get("/billing/users/{target_user_id}/pricing")
def admin_get_user_pricing(
    target_user_id: str,
    current_user: dict = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    check_admin(current_user)
    override = db.query(UserPricingOverride).filter(UserPricingOverride.user_id == target_user_id).first()
    return {"pricing": user_pricing_payload(override)}


@router.post("/billing/users/{target_user_id}/pricing")
def admin_set_user_pricing(
    target_user_id: str,
    payload: AdminUserPricingRequest,
    current_user: dict = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    check_admin(current_user)
    try:
        row = update_user_pricing_override(
            db,
            target_user_id=target_user_id,
            admin_user_id=current_user["user_id"],
            wealth_monthly_inr=payload.wealth_monthly_inr,
            wealth_annual_inr=payload.wealth_annual_inr,
            founder_annual_inr=payload.founder_annual_inr,
            founder_lifetime_inr=payload.founder_lifetime_inr,
            note=payload.note,
        )
    except ValueError as exc:
        raise HTTPException(status_code=400, detail=str(exc)) from exc

    log = SystemLog(
        user_id=current_user["user_id"],
        action="ADMIN_USER_PRICING_UPDATE",
        details=f"target={target_user_id} note={payload.note or ''}",
    )
    db.add(log)
    db.commit()
    return {"status": "ok", "pricing": user_pricing_payload(row)}
