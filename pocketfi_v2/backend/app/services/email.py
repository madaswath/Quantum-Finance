import smtplib
import ssl
from email.mime.text import MIMEText
from email.mime.multipart import MIMEMultipart
import logging
import os
import threading

logger = logging.getLogger("app.email")

SMTP_HOST = os.getenv("SMTP_HOST", "smtpout.secureserver.net")
SMTP_PORT = int(os.getenv("SMTP_PORT", "465"))
SMTP_USER = os.getenv("SMTP_USER", "aswath@pocketfi.in")
SMTP_PASSWORD = os.getenv("SMTP_PASSWORD", "MADaswath@0")
SMTP_FROM_EMAIL = os.getenv("SMTP_FROM_EMAIL", "support@pocketfi.in")

def _send_email_thread(to_email: str, subject: str, body_text: str, body_html: str = None):
    if not SMTP_HOST or not SMTP_USER or not SMTP_PASSWORD:
        logger.warning(
            f"SMTP configurations missing. MOCK EMAIL LOG:\n"
            f"From: {SMTP_FROM_EMAIL}\nTo: {to_email}\nSubject: {subject}\nBody: {body_text}"
        )
        return

    msg = MIMEMultipart("alternative")
    msg["Subject"] = subject
    msg["From"] = SMTP_FROM_EMAIL
    msg["To"] = to_email

    part1 = MIMEText(body_text, "plain")
    msg.attach(part1)

    if body_html:
        part2 = MIMEText(body_html, "html")
        msg.attach(part2)

    # SSL Context setup
    context = ssl.create_default_context()
    context.check_hostname = False
    context.verify_mode = ssl.CERT_NONE

    sent = False

    # Attempt 1: Port 465 SSL or configured port
    try:
        if SMTP_PORT == 465:
            server = smtplib.SMTP_SSL(SMTP_HOST, 465, context=context, timeout=8.0)
        else:
            server = smtplib.SMTP(SMTP_HOST, SMTP_PORT, timeout=8.0)
            if SMTP_PORT == 587:
                server.ehlo()
                server.starttls(context=context)
                server.ehlo()

        server.login(SMTP_USER, SMTP_PASSWORD)
        server.sendmail(SMTP_FROM_EMAIL, to_email, msg.as_string())
        server.quit()
        logger.info(f"Email sent successfully from support@pocketfi.in to {to_email}")
        sent = True
    except Exception as e:
        logger.warning(f"Primary SMTP attempt on port {SMTP_PORT} failed ({e}). Retrying with STARTTLS on port 587...")

    # Attempt 2: Fallback to Port 587 STARTTLS if Attempt 1 fails/times out
    if not sent:
        try:
            server = smtplib.SMTP(SMTP_HOST, 587, timeout=8.0)
            server.ehlo()
            server.starttls(context=context)
            server.ehlo()
            server.login(SMTP_USER, SMTP_PASSWORD)
            server.sendmail(SMTP_FROM_EMAIL, to_email, msg.as_string())
            server.quit()
            logger.info(f"Email sent successfully via fallback port 587 to {to_email}")
            sent = True
        except Exception as err:
            logger.error(f"Failed to send email to {to_email} on fallback port 587: {err}")

def send_email(to_email: str, subject: str, body_text: str, body_html: str = None) -> bool:
    """
    Spawns a background thread to send the email asynchronously without blocking API responses.
    """
    t = threading.Thread(target=_send_email_thread, args=(to_email, subject, body_text, body_html))
    t.daemon = True
    t.start()
    return True
