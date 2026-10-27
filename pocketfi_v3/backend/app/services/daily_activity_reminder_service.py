"""Daily nudge to sign in and log today's transactions (in-app + optional email)."""

from __future__ import annotations

import logging
from datetime import date, datetime, timezone
from zoneinfo import ZoneInfo

from sqlalchemy.exc import IntegrityError
from sqlalchemy.orm import Session

from app.models.finance import (
    DailyReminderBatchRun,
    DailyReminderDelivery,
    Notification,
    Transaction,
)
from app.models.user import Profile
from app.services.email import EmailDeliveryError, send_email_sync
from app.services.notification_preferences_service import (
    channel_enabled,
    get_profile_notification_preferences,
)

logger = logging.getLogger(__name__)

IST = ZoneInfo("Asia/Kolkata")
REMINDER_TYPE = "daily_activity_reminder"
REMINDER_HOUR_IST = 9
CHANNEL_EMAIL = "email"
CHANNEL_IN_APP = "in_app"
DELIVERY_PENDING = "pending"
DELIVERY_SENT = "sent"
DELIVERY_FAILED = "failed"


def _today_ist() -> date:
    return datetime.now(timezone.utc).astimezone(IST).date()


def _marker_for(day: date) -> str:
    return f"daily:{day.isoformat()}"


def user_has_transaction_on_date(db: Session, user_id: str, day: date) -> bool:
    return (
        db.query(Transaction.id)
        .filter(Transaction.user_id == user_id, Transaction.transaction_date == day)
        .limit(1)
        .first()
        is not None
    )


def resolve_daily_activity_reminders_for_user(
    db: Session,
    user_id: str,
    *,
    day: date | None = None,
) -> int:
    """Mark pending daily in-app reminders resolved for the given IST day."""
    day = day or _today_ist()
    marker = _marker_for(day)
    pending = (
        db.query(Notification)
        .filter(
            Notification.user_id == user_id,
            Notification.type == REMINDER_TYPE,
            Notification.status == "pending",
            Notification.message.like(f"{marker}|%"),
        )
        .all()
    )
    for notif in pending:
        notif.status = "resolved"
    if pending:
        db.commit()
    return len(pending)


def _pending_daily_notification(db: Session, user_id: str, day: date) -> Notification | None:
    marker = _marker_for(day)
    return (
        db.query(Notification)
        .filter(
            Notification.user_id == user_id,
            Notification.type == REMINDER_TYPE,
            Notification.message.like(f"{marker}|%"),
            Notification.status == "pending",
        )
        .first()
    )


def _create_in_app_reminder(db: Session, user_id: str, day: date) -> Notification | None:
    if _pending_daily_notification(db, user_id, day):
        return None
    marker = _marker_for(day)
    notif = Notification(
        user_id=user_id,
        title="Log today's money",
        message=(
            f"{marker}|Log today's spending or income. "
            f"You earn XP and credit points. 100 credits unlocks an extra goal."
        ),
        type=REMINDER_TYPE,
        status="pending",
    )
    db.add(notif)
    return notif


def _try_claim_email_delivery(db: Session, user_id: str, day: date) -> DailyReminderDelivery | None:
    """Insert delivery row; unique constraint ensures one email per user per IST day."""
    existing = (
        db.query(DailyReminderDelivery)
        .filter(DailyReminderDelivery.user_id == user_id, DailyReminderDelivery.reminder_date == day)
        .first()
    )
    if existing:
        return None
    row = DailyReminderDelivery(
        user_id=user_id,
        reminder_date=day,
        channel=CHANNEL_EMAIL,
        status=DELIVERY_PENDING,
    )
    db.add(row)
    try:
        with db.begin_nested():
            db.flush()
        db.commit()
        db.refresh(row)
        return row
    except IntegrityError:
        db.rollback()
        return None


def _send_reminder_email(profile: Profile, day: date) -> None:
    subject = "PocketFi — quick reminder to log today's transactions"
    body = (
        f"Hi {profile.name},\n\n"
        f"We didn't see any transactions logged for {day.strftime('%d %b %Y')} yet.\n\n"
        f"Open PocketFi and record today's spending or income. "
        f"You earn XP and credit points. 100 credits unlocks an extra goal, up to two extra goals.\n\n"
        f"— PocketFi\n"
        f"You can turn off these reminders in Settings → Notifications."
    )
    send_email_sync(to_email=profile.email, subject=subject, body_text=body)


def _try_claim_batch_run(db: Session, day: date) -> DailyReminderBatchRun | None:
    existing = db.query(DailyReminderBatchRun).filter(DailyReminderBatchRun.run_date == day).first()
    if existing:
        return None
    batch = DailyReminderBatchRun(run_date=day, emails_sent=0)
    db.add(batch)
    try:
        with db.begin_nested():
            db.flush()
        db.commit()
        db.refresh(batch)
        return batch
    except IntegrityError:
        db.rollback()
        return None


def _complete_batch_run(db: Session, batch: DailyReminderBatchRun, emails_sent: int) -> None:
    batch.emails_sent = emails_sent
    batch.completed_at = datetime.now(timezone.utc)
    db.add(batch)
    db.commit()


def sync_daily_activity_reminder_for_user(db: Session, profile: Profile, *, day: date | None = None) -> bool:
    """Create in-app reminder when enabled and user has no transactions today."""
    day = day or _today_ist()
    if profile.status != "active":
        return False
    if user_has_transaction_on_date(db, profile.user_id, day):
        resolve_daily_activity_reminders_for_user(db, profile.user_id, day=day)
        return False
    prefs = get_profile_notification_preferences(profile)
    if not channel_enabled(prefs, "daily_transaction_reminder", "inApp"):
        return False
    created = _create_in_app_reminder(db, profile.user_id, day)
    if created:
        db.commit()
        return True
    return False


def run_daily_activity_reminder_batch(db: Session, *, force: bool = False) -> dict[str, int]:
    """
    Once per IST calendar day (9:00–9:59 IST), email opted-in users with no transactions today.
    Batch and per-user sends are idempotent via primary key / unique constraints.
    """
    now_ist = datetime.now(timezone.utc).astimezone(IST)
    day = _today_ist()
    if not force and now_ist.hour != REMINDER_HOUR_IST:
        return {"skipped": 1, "emailed": 0, "profiles": 0, "reason": "outside_window"}

    batch = _try_claim_batch_run(db, day) if not force else None
    if not force and batch is None:
        return {"skipped": 1, "emailed": 0, "profiles": 0, "reason": "already_ran"}

    emailed = 0
    scanned = 0
    profiles = db.query(Profile).filter(Profile.status == "active").all()
    for profile in profiles:
        scanned += 1
        prefs = get_profile_notification_preferences(profile)
        if not channel_enabled(prefs, "daily_transaction_reminder", "email"):
            continue
        if user_has_transaction_on_date(db, profile.user_id, day):
            continue
        delivery = _try_claim_email_delivery(db, profile.user_id, day)
        if not delivery:
            continue
        try:
            _send_reminder_email(profile, day)
            delivery.status = DELIVERY_SENT
            db.commit()
            emailed += 1
        except (EmailDeliveryError, Exception) as exc:
            logger.warning("Daily reminder email failed for %s: %s", profile.user_id, exc)
            delivery.status = DELIVERY_FAILED
            db.commit()

    if batch is not None:
        _complete_batch_run(db, batch, emailed)
    elif force:
        db.commit()

    return {"skipped": 0, "emailed": emailed, "profiles": scanned, "reason": "ok"}


def reward_logged_spending(db: Session, user_id: str, day: date) -> None:
    """Once per day, logging a transaction earns XP and credit points and keeps the streak."""
    from app.services.engagement_service import award_credits, award_xp, update_daily_streak

    key = f"daily_spend_{user_id}_{day.isoformat()}"
    try:
        award_xp(
            db,
            user_id,
            "daily_spend",
            10,
            idempotency_key=key,
            metadata={"day": day.isoformat()},
        )
        award_credits(
            db,
            user_id,
            5,
            idempotency_key=f"{key}:credits",
            activity_type="daily_spend_credits",
            metadata={"day": day.isoformat()},
        )
        update_daily_streak(db, user_id, day)
    except Exception:
        logger.exception("Daily spend reward skipped for user %s", user_id)


def on_transaction_logged(db: Session, user_id: str, transaction_date: date | None = None) -> None:
    """Suppress stale daily reminders once the user logs a transaction for today (IST) or transaction_date."""
    today = _today_ist()
    target_day = transaction_date or today
    resolve_daily_activity_reminders_for_user(db, user_id, day=target_day)
    if target_day != today and user_has_transaction_on_date(db, user_id, today):
        resolve_daily_activity_reminders_for_user(db, user_id, day=today)
    if target_day == today:
        reward_logged_spending(db, user_id, today)
