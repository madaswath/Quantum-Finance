from __future__ import annotations

from datetime import date, timedelta

from sqlalchemy.orm import Session

from app.models.finance import Notification, RecurringEntry, Account


def sync_recurring_due_notifications(db: Session, user_id: str, lookahead_days: int = 5) -> None:
    """Create pending notifications for recurring entries due within the lookahead window."""
    today = date.today()
    window_end = today + timedelta(days=lookahead_days)

    entries = (
        db.query(RecurringEntry)
        .filter(
            RecurringEntry.user_id == user_id,
            RecurringEntry.next_due_date >= today,
            RecurringEntry.next_due_date <= window_end,
        )
        .all()
    )

    for entry in entries:
        marker = f"recurring:{entry.id}"
        existing = (
            db.query(Notification)
            .filter(
                Notification.user_id == user_id,
                Notification.type == "recurring_due",
                Notification.message.like(f"{marker}|%"),
                Notification.status == "pending",
            )
            .first()
        )
        if existing:
            continue

        account_name = ""
        if entry.account_id:
            acc = db.query(Account).filter(Account.id == entry.account_id).first()
            account_name = f" via {acc.name}" if acc else ""

        days_left = (entry.next_due_date - today).days
        when_label = "today" if days_left == 0 else f"in {days_left} day{'s' if days_left != 1 else ''}"

        db.add(
            Notification(
                user_id=user_id,
                title=f"Upcoming: {entry.title}",
                message=(
                    f"{marker}|{entry.title} of ₹{float(entry.amount):,.2f} is due on "
                    f"{entry.next_due_date}{account_name} ({when_label})."
                ),
                type="recurring_due",
                status="pending",
            )
        )

    db.commit()
