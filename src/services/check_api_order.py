
from datetime import datetime
from src.collectors.workingstudentjobs import WorkingStudentJobsCollector


def parse_date(value):
    if not value:
        return None

    try:
        return datetime.fromisoformat(
            value.replace("Z", "+00:00")
        )
    except (ValueError, TypeError):
        return None


def main():
    collector = WorkingStudentJobsCollector()

    print("Checking API job ordering...")

    jobs = collector.fetch_jobs(
        limit=300,
        max_pages=3
    )

    print(f"\nJobs inspected: {len(jobs)}")

    dates = []

    for index, job in enumerate(jobs):
        posted_at = job.get("posted_at")
        parsed = parse_date(posted_at)

        dates.append(parsed)

        if index < 10:
            print(
                f"{index + 1}. "
                f"{job.get('title')} | "
                f"Posted: {posted_at}"
            )

    valid_dates = [d for d in dates if d is not None]

    if len(valid_dates) < 2:
        print("\nNot enough valid dates to determine ordering.")
        return

    newest_first = all(
        valid_dates[i] >= valid_dates[i + 1]
        for i in range(len(valid_dates) - 1)
    )

    oldest_first = all(
        valid_dates[i] <= valid_dates[i + 1]
        for i in range(len(valid_dates) - 1)
    )

    print("\n========== ORDERING RESULT ==========")

    print("Newest date:", max(valid_dates))
    print("Oldest date:", min(valid_dates))

    if newest_first:
        print("Observed order: NEWEST FIRST")
    elif oldest_first:
        print("Observed order: OLDEST FIRST")
    else:
        print("Observed order: NOT STRICTLY CHRONOLOGICAL")

    print("\nCheck completed.")


if __name__ == "__main__":
    main()
