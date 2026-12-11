
import json
import logging
from datetime import datetime, timezone

from src.database.connection import SessionLocal
from src.database.models import Job

logger = logging.getLogger(__name__)


def save_jobs(jobs: list[dict]) -> dict:
    """
    Save fetched jobs and queue notifications for new jobs.
    Existing job IDs are skipped.
    """

    inserted = 0
    skipped = 0
    inserted_ids = []

    with SessionLocal() as session:
        try:
            for item in jobs:
                job_id = item.get("id")

                if not job_id:
                    skipped += 1
                    continue

                if session.get(Job, job_id):
                    skipped += 1
                    continue

                company = item.get("company") or {}
                location = item.get("location") or {}

                job = Job(
                    id=job_id,
                    title=item.get("title"),
                    company_name=company.get("name"),
                    company_slug=company.get("slug"),
                    company_website=company.get("website_domain"),
                    company_logo=company.get("logo_url"),
                    city=location.get("city"),
                    city_slug=location.get("city_slug"),
                    state=location.get("state"),
                    state_code=location.get("state_code"),
                    country_code=location.get("country_code"),
                    postal_code=location.get("postal_code"),
                    latitude=str(location.get("latitude"))
                    if location.get("latitude") is not None else None,
                    longitude=str(location.get("longitude"))
                    if location.get("longitude") is not None else None,
                    types=item.get("types"),
                    field=item.get("field"),
                    sub_field=item.get("sub_field"),
                    working_mode=item.get("working_mode"),
                    salary=item.get("salary"),
                    skills=item.get("skills"),
                    languages=item.get("languages"),
                    details=item.get("details"),
                    posted_at=item.get("posted_at"),
                    first_seen_at=item.get("first_seen_at"),
                    expires_at=item.get("expires_at"),
                    discovered_at=datetime.now(timezone.utc).isoformat(),
                    job_url=item.get("url"),
                    apply_url=item.get("apply_url"),
                    raw_json=json.dumps(item, ensure_ascii=False),
                )

                session.add(job)
                inserted += 1
                inserted_ids.append(job_id)

            session.commit()

        except Exception:
            session.rollback()
            raise

    return {
    "inserted": inserted,
    "skipped": skipped,
    "total_received": len(jobs),
    "inserted_ids": inserted_ids,
}
