
import logging
from datetime import datetime, timezone

from src.database.connection import SessionLocal
from src.database.models import Job, Notification
from src.notifications.telegram_service import send_message

logger = logging.getLogger(__name__)

MAX_ATTEMPTS = 3


def format_job_message(job):
    raw = job.raw_json

    import json
    data = json.loads(raw)

    languages = data.get("languages") or {}

    german = languages.get("german", "unknown")
    english = languages.get("english", "unknown")

    location = job.city or "Location not specified"

    if (job.working_mode or "").lower() == "remote":
        location = f"{location} (Remote)"

    job_url = job.job_url or job.apply_url or ""

    return (
        "🔔 NEW MATCHING JOB\n\n"
        f"💼 {job.title or 'Untitled position'}\n"
        f"🏢 {job.company_name or 'Unknown company'}\n"
        f"📍 {location}\n"
        f"🏠 Work mode: {job.working_mode or 'Unknown'}\n"
        f"🇩🇪 German: {german}\n"
        f"🇬🇧 English: {english}\n\n"
        f"🔗 {job_url}"
    )


def dispatch_pending_notifications():
    sent = 0
    failed = 0
    skipped = 0

    with SessionLocal() as session:
        pending = (
            session.query(Notification)
            .filter(
                Notification.status == "pending",
                Notification.attempts < MAX_ATTEMPTS,
            )
            .all()
        )

        for notification in pending:
            job = session.get(Job, notification.job_id)

            if not job:
                notification.status = "failed"
                notification.last_error = "Job not found"
                failed += 1
                continue

            try:
                message = format_job_message(job)
                send_message(message)

                notification.status = "sent"
                notification.sent_at = datetime.now(
                    timezone.utc
                ).isoformat()

                sent += 1

            except Exception as exc:
                notification.attempts += 1

                # Avoid logging exception text; it may contain request URLs.
                notification.last_error = type(exc).__name__

                if notification.attempts >= MAX_ATTEMPTS:
                    notification.status = "failed"

                failed += 1
                logger.error(
                    "Telegram delivery failed for job %s (%s)",
                    notification.job_id,
                    type(exc).__name__,
                )

            session.commit()

    return {
        "sent": sent,
        "failed": failed,
        "skipped": skipped,
    }
