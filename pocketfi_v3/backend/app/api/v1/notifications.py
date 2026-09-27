import uuid
from typing import List, Dict, Any
from fastapi import APIRouter, Depends, HTTPException, Body
from sqlalchemy.orm import Session
from app.core.database import get_db
from app.core.security import get_current_user
from app.models.finance import Notification, Transaction
from app.models.user import Profile
from app.services.daily_activity_reminder_service import sync_daily_activity_reminder_for_user
from app.services.notification_service import sync_recurring_due_notifications

router = APIRouter(prefix="/notifications", tags=["Notifications Center"])

@router.get("")
def list_notifications(
    current_user: dict = Depends(get_current_user),
    db: Session = Depends(get_db)
):
    user_id = current_user["user_id"]
    sync_recurring_due_notifications(db, user_id, lookahead_days=5)
    profile = db.query(Profile).filter(Profile.user_id == user_id).first()
    if profile:
        sync_daily_activity_reminder_for_user(db, profile)

    notifications = db.query(Notification).filter(
        Notification.user_id == user_id,
        Notification.status == "pending"
    ).order_by(Notification.created_at.desc()).all()

    results = []
    for n in notifications:
        tx_details = None
        if n.transaction_id:
            tx = db.query(Transaction).filter(Transaction.id == n.transaction_id).first()
            if tx:
                tx_details = {
                    "id": str(tx.id),
                    "merchant": tx.merchant,
                    "amount": float(tx.amount),
                    "type": tx.type,
                    "category": tx.category,
                    "date": str(tx.transaction_date)
                }

        results.append({
            "id": str(n.id),
            "user_id": n.user_id,
            "title": n.title,
            "message": n.message,
            "type": n.type,
            "status": n.status,
            "transaction_id": str(n.transaction_id) if n.transaction_id else None,
            "transaction": tx_details,
            "created_at": str(n.created_at)
        })

    return results

@router.post("/{id}/resolve")
def resolve_notification(
    id: str,
    payload: Dict[str, Any] = Body(...),
    current_user: dict = Depends(get_current_user),
    db: Session = Depends(get_db)
):
    user_id = current_user["user_id"]
    action = payload.get("action", "keep")  # "keep" | "delete"

    try:
        parsed_id = uuid.UUID(str(id))
    except (ValueError, TypeError, AttributeError):
        parsed_id = id
    notif = db.query(Notification).filter(Notification.id == parsed_id, Notification.user_id == user_id).first()
    if not notif:
        raise HTTPException(status_code=404, detail="Notification not found")

    if action == "delete" and notif.transaction_id and notif.type == "duplicate_review":
        tx = db.query(Transaction).filter(Transaction.id == notif.transaction_id, Transaction.user_id == user_id).first()
        if tx:
            db.delete(tx)

    notif.status = "resolved"
    db.commit()

    return {
        "status": "success",
        "action": action,
        "message": "Notification resolved successfully"
    }
