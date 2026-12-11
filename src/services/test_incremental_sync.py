
from datetime import datetime, timedelta, timezone

from src.collectors.workingstudentjobs import (
    WorkingStudentJobsCollector
)


def main():

    # Fetch jobs first discovered during the last 72 hours.
    since = (
        datetime.now(timezone.utc) - timedelta(hours=72)
    ).isoformat(timespec="seconds").replace("+00:00", "Z")

    print("Incremental synchronization test")
    print("Since:", since)

    collector = WorkingStudentJobsCollector()

    jobs = collector.fetch_jobs(
        limit=300,
        max_pages=3000,
        since=since
    )

    print("\n========== RESULTS ==========")
    print("Jobs fetched:", len(jobs))

    unique_ids = {
        job["id"] for job in jobs if job.get("id")
    }

    print("Unique job IDs:", len(unique_ids))

    print("\nFirst 10 jobs:")

    for job in jobs[:10]:
        print(
            job.get("title"),
            "| First seen:",
            job.get("first_seen_at"),
            "| ID:",
            job.get("id")
        )


if __name__ == "__main__":
    main()
