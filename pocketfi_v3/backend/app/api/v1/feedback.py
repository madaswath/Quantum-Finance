from fastapi import APIRouter, Depends, HTTPException, status
from pydantic import BaseModel
from typing import Optional, List
from sqlalchemy.orm import Session
from app.core.database import get_db
from app.core.security import get_current_user
from app.core.admin_auth import check_admin
from app.models.user import SupportTicket, Profile
from app.services.email import send_email

router = APIRouter(tags=["Feedback & Support Tickets"])

class PublicContactRequest(BaseModel):
    name: str
    email: str
    category: str
    subject: str
    message: str


@router.post("/public/contact")
def public_contact(payload: PublicContactRequest, db: Session = Depends(get_db)):
    """Public website contact form — no authentication required."""
    name = (payload.name or "").strip()
    email = (payload.email or "").strip().lower()
    subject = (payload.subject or "").strip()
    message = (payload.message or "").strip()
    category = (payload.category or "Other").strip()

    if not name or not email or not subject or not message:
        raise HTTPException(status_code=400, detail="Name, email, subject, and message are required.")
    if "@" not in email or len(email) > 320:
        raise HTTPException(status_code=400, detail="Please provide a valid email address.")

    ticket = SupportTicket(
        user_id=f"public:{email}",
        user_name=name,
        user_email=email,
        category=category,
        subject=subject,
        message=message,
        status="open",
    )
    db.add(ticket)
    db.commit()
    db.refresh(ticket)

    ticket_ref = str(ticket.id)[:8]
    receipt_body = (
        f"Hi {name},\n\n"
        f"Thanks for contacting PocketFi. We received your message and will respond as soon as we can.\n\n"
        f"Reference: #{ticket_ref}\n"
        f"Category: {category}\n"
        f"Subject: {subject}\n\n"
        f"Your message:\n\"{message}\"\n\n"
        f"— PocketFi Support\nsupport@pocketfi.in"
    )
    try:
        send_email(to_email=email, subject=f"PocketFi — we received your message [#{ticket_ref}]", body_text=receipt_body)
    except Exception:
        pass

    try:
        send_email(
            to_email="support@pocketfi.in",
            subject=f"[Public Contact] [{category}] {subject} — #{ticket_ref}",
            body_text=f"From: {name} <{email}>\nCategory: {category}\n\n{message}",
        )
    except Exception:
        pass

    return {
        "status": "success",
        "message": "Thanks. Your message has been received.",
        "reference": ticket_ref,
    }


class TicketCreateRequest(BaseModel):
    subject: str
    category: Optional[str] = "General"
    message: str

class AdminReplyRequest(BaseModel):
    reply_message: str

@router.post("/support/tickets")
def create_support_ticket(
    payload: TicketCreateRequest,
    current_user: dict = Depends(get_current_user),
    db: Session = Depends(get_db)
):
    user_id = current_user["user_id"]
    prof = db.query(Profile).filter(Profile.user_id == user_id).first()

    user_name = prof.name if prof else current_user.get("name", "Valued User")
    user_email = prof.email if prof else current_user.get("email", "user@pocketfi.local")

    ticket = SupportTicket(
        user_id=user_id,
        user_name=user_name,
        user_email=user_email,
        category=payload.category or "General",
        subject=payload.subject,
        message=payload.message,
        status="open"
    )
    db.add(ticket)
    db.commit()
    db.refresh(ticket)

    # Send receipt email to user from support@pocketfi.in
    receipt_subject = f"Support Ticket Received - [#{str(ticket.id)[:8]}] {payload.subject}"
    receipt_body = (
        f"Hi {user_name},\n\n"
        f"We have received your support request / feedback.\n\n"
        f"Ticket ID: #{str(ticket.id)[:8]}\n"
        f"Category: {payload.category}\n"
        f"Subject: {payload.subject}\n\n"
        f"Your Message:\n"
        f"\"{payload.message}\"\n\n"
        f"Our support team will review it and reply shortly.\n\n"
        f"Best regards,\n"
        f"Quantum PocketFi Support Team\n"
        f"support@pocketfi.in"
    )
    send_email(to_email=user_email, subject=receipt_subject, body_text=receipt_body)

    return {
        "status": "success",
        "message": "Feedback / Support Ticket created successfully!",
        "ticket": ticket
    }

@router.get("/support/tickets")
def list_user_tickets(
    current_user: dict = Depends(get_current_user),
    db: Session = Depends(get_db)
):
    user_id = current_user["user_id"]
    tickets = db.query(SupportTicket).filter(SupportTicket.user_id == user_id).order_by(SupportTicket.created_at.desc()).all()
    return tickets

@router.get("/admin/support/tickets")
def admin_list_all_tickets(
    current_user: dict = Depends(get_current_user),
    db: Session = Depends(get_db)
):
    check_admin(current_user)
    tickets = db.query(SupportTicket).order_by(SupportTicket.created_at.desc()).all()
    total_tickets = len(tickets)
    open_tickets = sum(1 for t in tickets if t.status == 'open')
    replied_tickets = sum(1 for t in tickets if t.status == 'replied')

    return {
        "total_tickets": total_tickets,
        "open_tickets": open_tickets,
        "replied_tickets": replied_tickets,
        "tickets": tickets
    }

@router.post("/admin/support/tickets/{ticket_id}/reply")
def admin_reply_ticket(
    ticket_id: str,
    payload: AdminReplyRequest,
    current_user: dict = Depends(get_current_user),
    db: Session = Depends(get_db)
):
    check_admin(current_user)
    ticket = db.query(SupportTicket).filter(SupportTicket.id == ticket_id).first()
    if not ticket:
        raise HTTPException(status_code=404, detail="Support Ticket not found")

    ticket.admin_response = payload.reply_message
    ticket.status = "replied"
    db.commit()
    db.refresh(ticket)

    # Send response email directly to user's email from support@pocketfi.in
    reply_subject = f"Re: [Ticket #{str(ticket.id)[:8]}] {ticket.subject}"
    reply_body = (
        f"Hi {ticket.user_name},\n\n"
        f"PocketFi Support has responded to your ticket #{str(ticket.id)[:8]} ({ticket.subject}):\n\n"
        f"---------------------------------------------------\n"
        f"RESPONSE FROM SUPPORT TEAM:\n"
        f"\"{payload.reply_message}\"\n"
        f"---------------------------------------------------\n\n"
        f"Your Original Query:\n"
        f"\"{ticket.message}\"\n\n"
        f"If you have further questions, reply directly to this email.\n\n"
        f"Best regards,\n"
        f"Quantum PocketFi Admin & Support Team\n"
        f"support@pocketfi.in"
    )
    send_email(to_email=ticket.user_email, subject=reply_subject, body_text=reply_body)

    return {
        "status": "success",
        "message": f"Reply sent successfully to {ticket.user_email} from support@pocketfi.in!",
        "ticket": ticket
    }
