from app.config import settings
from app.models import SupportTicket, User
from app.repositories.support_repository import SupportRepository
from app.schemas.support import FeedbackSubmitRequest
from app.services.email import send_email


class SupportService:
    def __init__(self, support_repo: SupportRepository):
        self.support_repo = support_repo

    async def submit_feedback(self, user: User, request_data: FeedbackSubmitRequest) -> dict:
        ticket = SupportTicket(
            user_id=user.id,
            subject=request_data.subject,
            category=request_data.category,
            message=request_data.message,
            status="open",
        )
        ticket = await self.support_repo.create_ticket(ticket)

        support_email = settings.SMTP_FROM_EMAIL
        admin_subject = f"[New Ticket #{ticket.id}] {request_data.category}: {request_data.subject}"
        admin_body = (
            f"A new support ticket has been raised by user: {user.email}\n\n"
            f"Ticket ID: {ticket.id}\n"
            f"Category: {request_data.category}\n"
            f"Subject: {request_data.subject}\n\n"
            f"Message:\n"
            f"-----------------------------------------\n"
            f"{request_data.message}\n"
            f"-----------------------------------------\n\n"
            f"To manage this ticket, check the database or administrative interface."
        )
        send_email(to_email=support_email, subject=admin_subject, body_text=admin_body)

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
        send_email(to_email=user.email, subject=user_subject, body_text=user_body)

        return {
            "status": "success",
            "message": "Feedback submitted successfully.",
            "ticket_id": str(ticket.id),
        }

    async def list_tickets(self, user: User) -> list[dict]:
        tickets = await self.support_repo.list_by_user(user.id)
        return [
            {
                "id": str(t.id),
                "subject": t.subject,
                "category": t.category,
                "message": t.message,
                "status": t.status,
                "created_at": t.created_at.isoformat() if t.created_at else None,
            }
            for t in tickets
        ]
