import logging
import smtplib
import ssl
from datetime import datetime, timedelta, timezone
from email.mime.multipart import MIMEMultipart
from email.mime.text import MIMEText
from typing import Any

from sqlalchemy.orm import Session

from app.core.config import settings

logger = logging.getLogger("app.email")

OUTBOX_QUEUED = "queued"
OUTBOX_IN_PROGRESS = "in_progress"
OUTBOX_SENT = "sent"
OUTBOX_FAILED = "failed"
OUTBOX_DEAD = "dead"


class EmailDeliveryError(Exception):
    """SMTP send failed or email is not configured."""


def smtp_configured() -> bool:
    return bool(
        (settings.SMTP_HOST or "").strip()
        and (settings.SMTP_USER or "").strip()
        and (settings.SMTP_PASSWORD or "").strip()
    )


def _build_message(
    to_email: str,
    subject: str,
    body_text: str,
    body_html: str | None = None,
) -> MIMEMultipart:
    msg = MIMEMultipart("alternative")
    msg["Subject"] = subject
    msg["From"] = settings.SMTP_FROM_EMAIL or settings.SMTP_USER
    msg["To"] = to_email
    msg.attach(MIMEText(body_text, "plain"))
    if body_html:
        msg.attach(MIMEText(body_html, "html"))
    return msg


def send_email_sync(
    to_email: str,
    subject: str,
    body_text: str,
    body_html: str | None = None,
) -> None:
    """Send one message over SMTP; raises EmailDeliveryError on failure or missing config."""
    if not to_email:
        raise EmailDeliveryError("Recipient email is required")
    if not smtp_configured():
        raise EmailDeliveryError("SMTP is not configured")

    from_addr = settings.SMTP_FROM_EMAIL or settings.SMTP_USER
    msg = _build_message(to_email, subject, body_text, body_html)
    context = ssl.create_default_context()
    host = settings.SMTP_HOST.strip()
    port = int(settings.SMTP_PORT or 465)
    timeout = float(settings.SMTP_TIMEOUT_SECONDS or 15.0)
    last_error: Exception | None = None

    def _attempt(primary_port: int, use_ssl: bool) -> None:
        nonlocal last_error
        try:
            if use_ssl:
                server = smtplib.SMTP_SSL(host, primary_port, context=context, timeout=timeout)
            else:
                server = smtplib.SMTP(host, primary_port, timeout=timeout)
                server.ehlo()
                server.starttls(context=context)
                server.ehlo()
            with server:
                server.login(settings.SMTP_USER, settings.SMTP_PASSWORD)
                server.sendmail(from_addr, to_email, msg.as_string())
            logger.info("Email sent to %s (subject=%s)", to_email, subject)
            return
        except Exception as exc:
            last_error = exc
            raise

    try:
        if port == 465:
            _attempt(465, use_ssl=True)
            return
        _attempt(port, use_ssl=False)
        return
    except Exception:
        if port != 587:
            try:
                _attempt(587, use_ssl=False)
                return
            except Exception as fallback_exc:
                last_error = fallback_exc
        raise EmailDeliveryError(str(last_error or "SMTP send failed")) from last_error


def enqueue_email(
    db: Session,
    *,
    to_email: str,
    subject: str,
    body_text: str,
    body_html: str | None = None,
    idempotency_key: str | None = None,
) -> "EmailOutbox | None":
    from app.models.finance import EmailOutbox

    if not smtp_configured():
        raise EmailDeliveryError("SMTP is not configured")

    if idempotency_key:
        existing = (
            db.query(EmailOutbox)
            .filter(EmailOutbox.idempotency_key == idempotency_key)
            .first()
        )
        if existing:
            return existing

    row = EmailOutbox(
        to_email=to_email,
        subject=subject,
        body_text=body_text,
        body_html=body_html,
        idempotency_key=idempotency_key,
        status=OUTBOX_QUEUED,
    )
    db.add(row)
    db.flush()
    return row


def _reclaim_stale_email_outbox_leases(db: Session, now: datetime) -> None:
    from app.models.finance import EmailOutbox

    stale = (
        db.query(EmailOutbox)
        .filter(
            EmailOutbox.status == OUTBOX_IN_PROGRESS,
            EmailOutbox.leased_until.isnot(None),
            EmailOutbox.leased_until < now,
        )
        .all()
    )
    for row in stale:
        row.status = OUTBOX_QUEUED
        row.leased_until = None
        logger.warning("Reclaimed expired email outbox lease for row %s", row.id)
    if stale:
        db.commit()


def _claim_email_outbox_rows(db: Session, *, now: datetime, limit: int, max_attempts: int):
    from app.models.finance import EmailOutbox

    lease_seconds = max(30, int(settings.EMAIL_OUTBOX_LEASE_SECONDS or 120))
    rows = (
        db.query(EmailOutbox)
        .filter(
            EmailOutbox.status.in_([OUTBOX_QUEUED, OUTBOX_FAILED]),
            EmailOutbox.attempts < max_attempts,
        )
        .order_by(EmailOutbox.created_at.asc())
        .limit(limit)
        .with_for_update(skip_locked=True)
        .all()
    )
    for row in rows:
        row.status = OUTBOX_IN_PROGRESS
        row.leased_until = now + timedelta(seconds=lease_seconds)
        row.attempts = int(row.attempts or 0) + 1
    if rows:
        db.commit()
    return rows


def process_email_outbox(db: Session, *, limit: int = 25) -> int:
    """Drain queued outbox rows synchronously (worker maintenance tick)."""
    if not smtp_configured():
        return 0

    now = datetime.now(timezone.utc)
    max_attempts = max(1, int(settings.EMAIL_OUTBOX_MAX_ATTEMPTS or 5))
    _reclaim_stale_email_outbox_leases(db, now)
    rows = _claim_email_outbox_rows(db, now=now, limit=limit, max_attempts=max_attempts)

    processed = 0
    for row in rows:
        try:
            send_email_sync(row.to_email, row.subject, row.body_text, row.body_html)
            row.status = OUTBOX_SENT
            row.sent_at = now
            row.last_error = None
            row.leased_until = None
            processed += 1
        except EmailDeliveryError as exc:
            row.last_error = str(exc)[:2000]
            row.leased_until = None
            if row.attempts >= max_attempts:
                row.status = OUTBOX_DEAD
            else:
                row.status = OUTBOX_FAILED
        db.commit()
    return processed


def send_email(to_email: str, subject: str, body_text: str, body_html: str | None = None) -> bool:
    """
    Enqueue email for durable delivery. Returns False when SMTP is not configured (fail closed).
    """
    if not smtp_configured():
        logger.error("SMTP not configured; refusing to enqueue email to %s", to_email)
        return False
    from app.core.database import SessionLocal

    db = SessionLocal()
    try:
        enqueue_email(
            db,
            to_email=to_email,
            subject=subject,
            body_text=body_text,
            body_html=body_html,
        )
        db.commit()
        return True
    except Exception:
        db.rollback()
        logger.exception("Failed to enqueue email to %s", to_email)
        return False
    finally:
        db.close()


def send_trial_started_email(to_email: str, name: str, end_date: Any) -> bool:
    if not to_email:
        return False

    end_str = end_date.strftime("%d %b %Y") if hasattr(end_date, "strftime") else str(end_date)
    subject = "Your 7-Day PocketFi Wealth Trial is Active! 🚀"

    body_text = f"""Hello {name},

Great news! Your 7-day complimentary trial of PocketFi Wealth has been activated.

Your trial is valid until: {end_str}

Here are the premium features now unlocked on your account:
• Monte Carlo FIRE Simulation: Run thousands of market projections to test your retirement plan.
• Arthur AI Copilot: Instant, tailored intelligence on your spending, investments, and net worth.
• Advanced PocketFi Score: Unlock your full 5-pillar health score and actionable recommendations.
• Unlimited Accounts & Goals: Track all your bank accounts, credit cards, investments, and financial goals.
• Investment Asset Allocation: Compare your asset breakdown against recommended targets.
• Proactive Insights & Monthly Reviews: Stay ahead of recurring expenses, savings targets, and net worth growth.

Get started by exploring your dashboard: https://pocketfi.in/dashboard

If you have any questions, simply reply to this email.

Best regards,
The PocketFi Team
https://pocketfi.in
"""

    body_html = f"""<!DOCTYPE html>
<html>
<head>
  <meta charset="utf-8">
  <style>
    body {{ font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, Helvetica, Arial, sans-serif; background-color: #0f172a; color: #f8fafc; margin: 0; padding: 24px; }}
    .card {{ background-color: #1e293b; border-radius: 16px; border: 1px solid #334155; max-width: 580px; margin: 0 auto; overflow: hidden; box-shadow: 0 10px 25px rgba(0,0,0,0.5); }}
    .header {{ background: linear-gradient(135deg, #10b981 0%, #059669 100%); padding: 28px 24px; text-align: center; }}
    .header h1 {{ margin: 0; color: #ffffff; font-size: 24px; font-weight: 800; letter-spacing: -0.5px; }}
    .badge {{ display: inline-block; background-color: rgba(255,255,255,0.2); color: #ffffff; font-size: 11px; font-weight: 700; padding: 4px 10px; border-radius: 9999px; text-transform: uppercase; margin-top: 8px; }}
    .content {{ padding: 28px 24px; color: #cbd5e1; font-size: 14px; line-height: 1.6; }}
    .content p {{ margin: 0 0 16px 0; }}
    .highlight-box {{ background-color: #0f172a; border: 1px solid #334155; border-radius: 12px; padding: 16px; margin: 20px 0; }}
    .feature-list {{ margin: 16px 0; padding: 0; list-style: none; }}
    .feature-list li {{ padding: 6px 0 6px 24px; position: relative; font-size: 13px; color: #e2e8f0; }}
    .feature-list li::before {{ content: "✓"; position: absolute; left: 0; color: #10b981; font-weight: bold; }}
    .btn {{ display: block; width: fit-content; margin: 24px auto 0 auto; background: #10b981; color: #ffffff !important; text-decoration: none; padding: 12px 28px; border-radius: 10px; font-weight: 700; font-size: 14px; text-align: center; }}
    .footer {{ padding: 20px 24px; background-color: #0f172a; text-align: center; font-size: 11px; color: #64748b; border-top: 1px solid #1e293b; }}
  </style>
</head>
<body>
  <div class="card">
    <div class="header">
      <h1>PocketFi Wealth</h1>
      <div class="badge">7-Day Complimentary Trial</div>
    </div>
    <div class="content">
      <p>Hello <strong>{name}</strong>,</p>
      <p>Your 7-day complimentary trial of <strong>PocketFi Wealth</strong> is now active!</p>
      
      <div class="highlight-box">
        <p style="margin: 0; font-size: 13px; color: #94a3b8;">Trial Access Period:</p>
        <p style="margin: 4px 0 0 0; font-size: 16px; font-weight: 800; color: #10b981;">Active until {end_str}</p>
      </div>

      <p style="font-weight: 600; color: #f8fafc; margin-bottom: 8px;">What's unlocked on your account:</p>
      <ul class="feature-list">
        <li><strong>Monte Carlo FIRE Simulation:</strong> Probabilistic retirement and financial independence modeling.</li>
        <li><strong>Arthur AI Financial Intelligence:</strong> Tailored analysis, monthly reviews, and strategic insights.</li>
        <li><strong>Full PocketFi Score:</strong> 5-pillar financial health deep-dive and custom recommendations.</li>
        <li><strong>Unlimited Accounts & Goals:</strong> Connect all your accounts, credit cards, wallets, and targets.</li>
        <li><strong>Investment Allocations:</strong> Smart asset mix guidance across equities, debt, mutual funds, and gold.</li>
        <li><strong>Proactive Sync & Analytics:</strong> Real-time net worth tracking and automated cash flow trendlines.</li>
      </ul>

      <a href="https://pocketfi.in/dashboard" class="btn">Launch Dashboard →</a>
    </div>
    <div class="footer">
      <p style="margin: 0;">PocketFi — Autonomous Fiduciary Financial Operating System</p>
      <p style="margin: 4px 0 0 0;">Need help? Reply directly to this email at support@pocketfi.in</p>
    </div>
  </div>
</body>
</html>
"""
    return send_email(to_email=to_email, subject=subject, body_text=body_text, body_html=body_html)


def send_subscription_activated_email(
    to_email: str,
    name: str,
    plan_name: str,
    billing_cycle: str,
    period_end_date: Any = None,
) -> bool:
    if not to_email:
        return False

    cycle_label = billing_cycle.capitalize() if billing_cycle else "Active"
    if period_end_date and hasattr(period_end_date, "strftime"):
        end_str = period_end_date.strftime("%d %b %Y")
    elif period_end_date:
        end_str = str(period_end_date)
    else:
        end_str = "Lifetime Access"

    subject = f"Welcome to PocketFi Wealth! 🎉 Your {plan_name} is Active"

    body_text = f"""Hello {name},

Thank you for upgrading to PocketFi Wealth! Your subscription for {plan_name} ({cycle_label}) has been successfully activated.

Subscription Details:
• Plan: {plan_name}
• Billing Cycle: {cycle_label}
• Next Renewal / Active Until: {end_str}

Premium Features Unlocked:
• Monte Carlo FIRE Simulation & Retirement Horizon Planner
• Arthur AI Financial Copilot (100+ credits/month)
• Full 5-Pillar PocketFi Score & Improvement Actions
• Unlimited Accounts, Goals, and CSV Imports/Exports
• Asset Allocation & Rebalancing Intelligence
• Proactive Financial Insights & Monthly AI Reviews

Explore your dashboard anytime: https://pocketfi.in/dashboard

Thank you for choosing PocketFi to manage and grow your financial future.

Best regards,
The PocketFi Team
https://pocketfi.in
"""

    body_html = f"""<!DOCTYPE html>
<html>
<head>
  <meta charset="utf-8">
  <style>
    body {{ font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, Helvetica, Arial, sans-serif; background-color: #0f172a; color: #f8fafc; margin: 0; padding: 24px; }}
    .card {{ background-color: #1e293b; border-radius: 16px; border: 1px solid #334155; max-width: 580px; margin: 0 auto; overflow: hidden; box-shadow: 0 10px 25px rgba(0,0,0,0.5); }}
    .header {{ background: linear-gradient(135deg, #10b981 0%, #047857 100%); padding: 28px 24px; text-align: center; }}
    .header h1 {{ margin: 0; color: #ffffff; font-size: 24px; font-weight: 800; letter-spacing: -0.5px; }}
    .badge {{ display: inline-block; background-color: rgba(255,255,255,0.2); color: #ffffff; font-size: 11px; font-weight: 700; padding: 4px 10px; border-radius: 9999px; text-transform: uppercase; margin-top: 8px; }}
    .content {{ padding: 28px 24px; color: #cbd5e1; font-size: 14px; line-height: 1.6; }}
    .content p {{ margin: 0 0 16px 0; }}
    .highlight-box {{ background-color: #0f172a; border: 1px solid #334155; border-radius: 12px; padding: 16px; margin: 20px 0; }}
    .detail-row {{ display: flex; justify-content: space-between; margin-bottom: 6px; font-size: 13px; }}
    .feature-list {{ margin: 16px 0; padding: 0; list-style: none; }}
    .feature-list li {{ padding: 6px 0 6px 24px; position: relative; font-size: 13px; color: #e2e8f0; }}
    .feature-list li::before {{ content: "✓"; position: absolute; left: 0; color: #10b981; font-weight: bold; }}
    .btn {{ display: block; width: fit-content; margin: 24px auto 0 auto; background: #10b981; color: #ffffff !important; text-decoration: none; padding: 12px 28px; border-radius: 10px; font-weight: 700; font-size: 14px; text-align: center; }}
    .footer {{ padding: 20px 24px; background-color: #0f172a; text-align: center; font-size: 11px; color: #64748b; border-top: 1px solid #1e293b; }}
  </style>
</head>
<body>
  <div class="card">
    <div class="header">
      <h1>PocketFi Wealth</h1>
      <div class="badge">Subscription Active</div>
    </div>
    <div class="content">
      <p>Hello <strong>{name}</strong>,</p>
      <p>Thank you for subscribing to <strong>PocketFi Wealth</strong>! Your account has been upgraded with full fiduciary intelligence.</p>
      
      <div class="highlight-box">
        <div class="detail-row"><span style="color: #94a3b8;">Plan:</span> <strong style="color: #f8fafc;">{plan_name}</strong></div>
        <div class="detail-row"><span style="color: #94a3b8;">Billing Cycle:</span> <strong style="color: #f8fafc;">{cycle_label}</strong></div>
        <div class="detail-row" style="margin-bottom: 0;"><span style="color: #94a3b8;">Renewal / Valid Until:</span> <strong style="color: #10b981;">{end_str}</strong></div>
      </div>

      <p style="font-weight: 600; color: #f8fafc; margin-bottom: 8px;">Your PocketFi Wealth Privileges:</p>
      <ul class="feature-list">
        <li><strong>Monte Carlo FIRE Simulator:</strong> Probabilistic financial independence modeling.</li>
        <li><strong>Arthur AI Financial Copilot:</strong> 100+ monthly AI credits for smart portfolio and expense analysis.</li>
        <li><strong>5-Pillar Health Score:</strong> Comprehensive assessment with targeted action steps.</li>
        <li><strong>Unlimited Accounts & Goals:</strong> No caps on banks, investments, or goal planning.</li>
        <li><strong>Asset Allocation Intelligence:</strong> Benchmark and rebalance your wealth across asset classes.</li>
        <li><strong>Proactive AI Insights:</strong> Automated monthly financial reviews and optimization tips.</li>
      </ul>

      <a href="https://pocketfi.in/dashboard" class="btn">Go to Dashboard →</a>
    </div>
    <div class="footer">
      <p style="margin: 0;">PocketFi — Autonomous Fiduciary Financial Operating System</p>
      <p style="margin: 4px 0 0 0;">Questions or feedback? Reach us anytime at support@pocketfi.in</p>
    </div>
  </div>
</body>
</html>
"""
    return send_email(to_email=to_email, subject=subject, body_text=body_text, body_html=body_html)
