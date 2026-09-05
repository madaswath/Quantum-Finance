from typing import List
from fastapi import APIRouter, Depends, HTTPException
from sqlalchemy.orm import Session
from sqlalchemy import func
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

router = APIRouter(prefix="/admin", tags=["Admin Console"])

def check_admin(user: dict):
    email = user.get("email", "").lower().strip()
    is_admin = user.get("is_admin", False) or email in ["support@pocketfi.in", "madaswath@gmail.com"]
    if not is_admin:
        raise HTTPException(status_code=403, detail="Admin privileges required")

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
