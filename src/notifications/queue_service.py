
from datetime import datetime, timezone

from src.database.connection import SessionLocal
from src.database.models import Job, Notification


def queue_matching_notifications(filtered):
    """
    Queue only jobs returned by the filtering engine.
    Existing notification records are never queued again.
    """

    matching_jobs = (
        filtered["best_matches"]
        + filtered["other_matches"]
    )

    queued = 0
    skipped = 0

    with SessionLocal() as session:
        try:
            for item in matching_jobs:
                job = item["job"]

                existing = session.get(Notification, job.id)

                if existing:
                    skipped += 1
                    continue

                notification = Notification(
                    job_id=job.id,
                    status="pending",
                    attempts=0,
                    created_at=datetime.now(
                        timezone.utc
                    ).isoformat(),
                )

                session.add(notification)
                queued += 1

            session.commit()

        except Exception:
            session.rollback()
            raise

    return {
        "queued": queued,
        "skipped": skipped,
    }

def queue_deutsche_bahn_test_job():

    job_id = "9244f958-3483-4b25-aaca-779ed4abe119"

    with SessionLocal() as session:

        job = session.get(Job, job_id)

        if not job:
            print("Deutsche Bahn test job not found.")
            return False

        existing = session.get(Notification, job.id)

        if existing:
            print(
                f"Notification already exists: {existing.status}"
            )
            return False

        notification = Notification(
            job_id=job.id,
            status="pending",
            attempts=0,
            created_at=datetime.now(
                timezone.utc
            ).isoformat(),
        )

        session.add(notification)
        session.commit()

        print(f"Queued test job: {job.title}")
        print(f"Location: {job.city}")

        return True


if __name__ == "__main__":
    from src.notifications.dispatcher import (
        dispatch_pending_notifications
    )

    queued = queue_deutsche_bahn_test_job()

    if queued:
        result = dispatch_pending_notifications()

        print("\nTelegram test result:")
        print(f"Sent: {result['sent']}")
        print(f"Failed: {result['failed']}")