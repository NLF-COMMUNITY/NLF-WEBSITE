# email_service.py
import logging
import smtplib
from email.mime.text import MIMEText

from config import settings

logger = logging.getLogger("nlf.email")


def send_email(to_email: str, subject: str, body: str) -> tuple[bool, str]:
    """Sends a plain-text email via SMTP. Returns (False, error_msg) instead of
    raising if SMTP isn't configured or fails, so caller knows exact reason."""
    if not settings.SMTP_USER:
        return False, "SMTP_USER environment variable is empty"
    if not settings.SMTP_PASSWORD:
        return False, "SMTP_PASSWORD environment variable is empty"

    password = settings.SMTP_PASSWORD.strip().replace(" ", "")

    msg = MIMEText(body)
    msg["Subject"] = subject
    msg["From"] = f"{settings.SMTP_FROM_NAME} <{settings.SMTP_USER}>"
    msg["To"] = to_email

    # Try configured port first, then fallback to alternate port (465 SSL vs 587 TLS)
    if settings.SMTP_PORT == 465:
        attempts = [(465, "ssl"), (587, "tls")]
    else:
        attempts = [(settings.SMTP_PORT, "tls"), (465, "ssl")]

    errors = []
    for port, mode in attempts:
        try:
            if mode == "ssl":
                with smtplib.SMTP_SSL(settings.SMTP_HOST, port, timeout=6) as server:
                    server.login(settings.SMTP_USER, password)
                    server.sendmail(settings.SMTP_USER, [to_email], msg.as_string())
            else:
                with smtplib.SMTP(settings.SMTP_HOST, port, timeout=6) as server:
                    server.starttls()
                    server.login(settings.SMTP_USER, password)
                    server.sendmail(settings.SMTP_USER, [to_email], msg.as_string())
            logger.info(f"Successfully sent OTP email to {to_email} via port {port} ({mode})")
            return True, ""
        except Exception as e:
            err_str = f"Port {port} ({mode}): {e}"
            logger.warning(f"SMTP attempt failed for {to_email}: {err_str}")
            errors.append(err_str)

    return False, " | ".join(errors)
