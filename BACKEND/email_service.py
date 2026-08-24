# email_service.py
import logging
import smtplib
from email.mime.text import MIMEText

from config import settings

logger = logging.getLogger("nlf.email")


def send_email(to_email: str, subject: str, body: str) -> bool:
    """Sends a plain-text email via SMTP. Returns False (and logs) instead of
    raising if SMTP isn't configured yet, so the calling endpoint can decide
    how to respond rather than 500ing."""
    if not settings.SMTP_USER or not settings.SMTP_PASSWORD:
        logger.warning(
            f"SMTP_USER/SMTP_PASSWORD not configured — email to {to_email} not sent. "
            f"Subject: {subject} | Body: {body}"
        )
        return False

    msg = MIMEText(body)
    msg["Subject"] = subject
    msg["From"] = f"{settings.SMTP_FROM_NAME} <{settings.SMTP_USER}>"
    msg["To"] = to_email

    try:
        with smtplib.SMTP(settings.SMTP_HOST, settings.SMTP_PORT, timeout=10) as server:
            server.starttls()
            server.login(settings.SMTP_USER, settings.SMTP_PASSWORD)
            server.sendmail(settings.SMTP_USER, [to_email], msg.as_string())
        return True
    except Exception as e:
        logger.error(f"Failed to send email to {to_email}: {e}")
        return False
