
import logging
from datetime import datetime, timedelta, timezone

from src.database.connection import init_db
from src.collectors.workingstudentjobs import WorkingStudentJobsCollector
from src.services.job_service import save_jobs
from src.services.filter_jobs import filter_jobs
from src.services.sync_state_service import (
    get_sync_value,
    set_sync_value,
    initialize_full_sync_timestamp,
)
from src.notifications.queue_service import queue_matching_notifications
from src.notifications.dispatcher import dispatch_pending_notifications


OVERLAP_HOURS = 72
FULL_SYNC_INTERVAL_HOURS = 24


def parse_timestamp(value: str) -> datetime:
    timestamp = datetime.fromisoformat(
        value.replace("Z", "+00:00")
    )

    if timestamp.tzinfo is None:
        timestamp = timestamp.replace(tzinfo=timezone.utc)

    return timestamp


def main():

    logging.basicConfig(
        level=logging.INFO,
        format="%(asctime)s | %(levelname)s | %(message)s"
    )

    print("\n======================================")
    print("       AI JOB HUNTING AGENT")
    print("======================================")

    init_db()

    now = datetime.now(timezone.utc)

    # Initialize the daily full-sync timer.
    initialize_full_sync_timestamp()

    last_full_sync_value = get_sync_value("last_full_sync")
    last_successful_sync_value = get_sync_value(
        "last_successful_sync"
    )

    last_full_sync = parse_timestamp(last_full_sync_value)

    # Check whether a daily full synchronization is due.
    full_sync_due = (
        now - last_full_sync
    ) >= timedelta(hours=FULL_SYNC_INTERVAL_HOURS)

    if full_sync_due:
        since = None
        print("\nDaily full synchronization is due.")
        print("Fetching all available jobs.")
    else:
        if last_successful_sync_value:
            previous_sync = parse_timestamp(
                last_successful_sync_value
            )
        else:
            # First incremental run: use a 72-hour lookback.
            previous_sync = now

        since_time = previous_sync - timedelta(
            hours=OVERLAP_HOURS
        )

        since = (
            since_time.isoformat(timespec="seconds")
            .replace("+00:00", "Z")
        )

        print("\nIncremental synchronization started.")
        print("Previous successful sync:", previous_sync)
        print("72-hour overlap starts:", since)

    collector = WorkingStudentJobsCollector()

    total_fetched = 0
    total_inserted = 0
    total_skipped = 0
    total_queued = 0
    total_sent = 0
    total_failed = 0

    print("\nFetching and processing jobs page by page...")

    # If since=None, this performs a full synchronization.
    for page_number, page_jobs in enumerate(
        collector.iter_job_pages(
            limit=300,
            max_pages=3000,
            since=since
        ),
        start=1
    ):

        print(f"\n========== PAGE {page_number} ==========")

        total_fetched += len(page_jobs)

        print("Jobs fetched:", len(page_jobs))

        # Save only jobs whose IDs are not already in SQLite.
        result = save_jobs(page_jobs)

        new_ids = result["inserted_ids"]

        total_inserted += result["inserted"]
        total_skipped += result["skipped"]

        print("New jobs inserted:", result["inserted"])
        print("Existing jobs skipped:", result["skipped"])

        if not new_ids:
            print("No new jobs on this page.")
            continue

        # Filter only newly inserted jobs.
        filtered = filter_jobs(job_ids=new_ids)

        matching_jobs = (
            filtered["best_matches"]
            + filtered["other_matches"]
        )

        print("Matching jobs:", len(matching_jobs))

        if not matching_jobs:
            continue

        # Queue matching jobs.
        queue_result = queue_matching_notifications(filtered)

        total_queued += queue_result["queued"]

        print("Notifications queued:", queue_result["queued"])

        # Send notifications.
        if queue_result["queued"] > 0:

            notification_result = (
                dispatch_pending_notifications()
            )

            total_sent += notification_result["sent"]
            total_failed += notification_result["failed"]

            print("Telegram messages sent:", notification_result["sent"])
            print("Telegram messages failed:", notification_result["failed"])

    # Update sync timestamps only after all pages complete successfully.
    completed_at = datetime.now(timezone.utc).isoformat()

    set_sync_value("last_successful_sync", completed_at)

    if full_sync_due:
        set_sync_value("last_full_sync", completed_at)

    print("\n======================================")
    print("           FINAL SUMMARY")
    print("======================================")

    print("Sync type:", "FULL" if full_sync_due else "INCREMENTAL")
    print("Total jobs fetched:", total_fetched)
    print("New jobs inserted:", total_inserted)
    print("Existing jobs skipped:", total_skipped)
    print("Notifications queued:", total_queued)
    print("Telegram messages sent:", total_sent)
    print("Telegram messages failed:", total_failed)

    print("\nSynchronization completed successfully!")


if __name__ == "__main__":
    main()
