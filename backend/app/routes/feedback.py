from fastapi import APIRouter, Depends, HTTPException, status
from sqlalchemy.ext.asyncio import AsyncSession
from pydantic import BaseModel, Field
from app.database import get_db
from app.models import User, SupportTicket
from app.routes.auth import get_current_user
from app.services.email import send_email
from app.config import settings

router = APIRouter(prefix="/feedback", tags=["Feedback & Support"])

class FeedbackSubmitRequest(BaseModel):
    subject: str = Field(..., max_length=255)
    category: str = Field(..., max_length=100)
    message: str

@router.post("", status_code=status.HTTP_201_CREATED)
async def submit_feedback(
    request_data: FeedbackSubmitRequest,
    current_user: User = Depends(get_current_user),
    db: AsyncSession = Depends(get_db)
):
    # Save support ticket to database
    ticket = SupportTicket(
        user_id=current_user.id,
        subject=request_data.subject,
        category=request_data.category,
        message=request_data.message,
        status="open"
    )
    db.add(ticket)
    await db.commit()
    await db.refresh(ticket)

    # Prepare notification email contents
    support_email = settings.SMTP_FROM_EMAIL
    admin_subject = f"[New Ticket #{ticket.id}] {request_data.category}: {request_data.subject}"
    admin_body = (
        f"A new support ticket has been raised by user: {current_user.email}\n\n"
        f"Ticket ID: {ticket.id}\n"
        f"Category: {request_data.category}\n"
        f"Subject: {request_data.subject}\n\n"
        f"Message:\n"
        f"-----------------------------------------\n"
        f"{request_data.message}\n"
        f"-----------------------------------------\n\n"
        f"To manage this ticket, check the database or administrative interface."
    )
    
    # Send email notification to Support Desk
    send_email(to_email=support_email, subject=admin_subject, body_text=admin_body)

    # Send confirmation email to the user
    user_subject = f"Support Ticket Received - #{ticket.id}"
    user_body = (
        f"Hi there,\n\n"
        f"We've received your support/feedback request. Our team will review it shortly.\n\n"
        f"Ticket Details:\n"
        f"Ticket ID: {ticket.id}\n"
        f"Category: {request_data.category}\n"
        f"Subject: {request_data.subject}\n\n"
        f"Your Message:\n"
        f"\"{request_data.message}\"\n\n"
        f"Thanks for using PocketFi!\n"
        f"Best regards,\n"
        f"PocketFi Support Team ({settings.SMTP_FROM_EMAIL})"
    )
    send_email(to_email=current_user.email, subject=user_subject, body_text=user_body)

    return {
        "status": "success",
        "message": "Feedback submitted successfully.",
        "ticket_id": str(ticket.id)
    }

from sqlalchemy.future import select

@router.get("/tickets")
async def list_tickets(
    current_user: User = Depends(get_current_user),
    db: AsyncSession = Depends(get_db)
):
    result = await db.execute(
        select(SupportTicket)
        .filter(SupportTicket.user_id == current_user.id)
        .order_by(SupportTicket.created_at.desc())
    )
    tickets = result.scalars().all()
    return [
        {
            "id": str(t.id),
            "subject": t.subject,
            "category": t.category,
            "message": t.message,
            "status": t.status,
            "created_at": t.created_at.isoformat() if t.created_at else None
        }
        for t in tickets
    ]
