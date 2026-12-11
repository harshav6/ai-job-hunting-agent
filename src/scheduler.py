
import logging
import time

from apscheduler.schedulers.blocking import BlockingScheduler
from apscheduler.triggers.interval import IntervalTrigger

from src.main import main


# Logging configuration
logging.basicConfig(
    level=logging.INFO,
    format="%(asctime)s | %(levelname)s | %(message)s"
)


def run_agent():
    """Execute the AI Job Hunting Agent and track execution time."""

    logging.info("=" * 60)
    logging.info("Starting AI Job Hunting Agent...")

    start_time = time.time()

    try:
        main()
        logging.info("Agent execution completed successfully.")

    except Exception:
        logging.exception("Agent execution failed.")

    finally:
        execution_time = time.time() - start_time

        logging.info(
            "Total execution time: %.2f seconds (%.2f minutes)",
            execution_time,
            execution_time / 60
        )

        logging.info("=" * 60)


def start_scheduler():
    """Start the 15-minute background scheduler."""

    scheduler = BlockingScheduler(
        timezone="Europe/Berlin"
    )

    scheduler.add_job(
        run_agent,
        trigger=IntervalTrigger(
            minutes=15,
            timezone="Europe/Berlin"
        ),
        id="job_hunting_agent",
        name="AI Job Hunting Agent",
        max_instances=1,
        coalesce=True,
        misfire_grace_time=600,
        replace_existing=True
    )

    logging.info("AI Job Hunting Agent scheduler initialized.")
    logging.info("Execution interval: 15 minutes")
    logging.info("Timezone: Europe/Berlin")
    logging.info("Maximum concurrent executions: 1")

    # Execute once immediately on startup.
    run_agent()

    try:
        logging.info("Scheduler started. Waiting for next execution...")
        scheduler.start()

    except (KeyboardInterrupt, SystemExit):
        logging.info("Shutdown signal received.")

    finally:
        if scheduler.running:
            scheduler.shutdown(wait=True)

        logging.info("Scheduler stopped.")


if __name__ == "__main__":
    start_scheduler()
