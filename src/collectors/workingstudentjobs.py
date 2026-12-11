
import time
import logging
from datetime import datetime
from typing import Any, Iterator

import requests


logger = logging.getLogger(__name__)


class WorkingStudentJobsCollector:

    BASE_URL = "https://www.workingstudentjobs.de/api/v1/jobs"

    def __init__(self):
        self.session = requests.Session()
        self.session.headers.update({
            "User-Agent": "AIJobHuntingAgent/1.0"
        })

    def _fetch_page(
        self,
        url: str,
        params: dict | None = None
    ) -> dict:

        for attempt in range(3):
            response = self.session.get(
                url,
                params=params,
                timeout=30
            )

            if response.status_code == 429:
                wait = int(
                    response.headers.get("Retry-After", 60)
                )
                logger.warning(
                    "Rate limited. Waiting %s seconds.", wait
                )
                time.sleep(wait)
                continue

            response.raise_for_status()
            return response.json()

        raise RuntimeError(
            "API request failed after repeated rate limits."
        )

    def iter_job_pages(
        self,
        limit: int = 100,
        max_pages: int = 1,
        since: str | None = None
    ) -> Iterator[list[dict[str, Any]]]:

        if not 1 <= limit <= 300:
            raise ValueError("Limit must be between 1 and 300.")

        if max_pages < 1:
            raise ValueError("max_pages must be at least 1.")

        next_url = self.BASE_URL
        page_count = 0

        params = {
            "limit": limit,
            "ref": "ai_job_hunting_agent"
        }

        if since:
            params["since"] = since

        total_jobs = 0

        while next_url and page_count < max_pages:

            payload = self._fetch_page(
                next_url,
                params=params if page_count == 0 else None
            )

            page_jobs = payload.get("data")

            if not isinstance(page_jobs, list):
                raise ValueError(
                    "Unexpected API response structure."
                )

            page_count += 1
            total_jobs += len(page_jobs)

            logger.info(
                "Fetched page %s: %s jobs",
                page_count,
                len(page_jobs)
            )

            yield page_jobs

            next_url = payload.get(
                "links", {}
            ).get("next")

        logger.info(
            "Finished fetching %s pages. Total jobs: %s",
            page_count,
            total_jobs
        )

    def fetch_jobs(
        self,
        limit: int = 100,
        max_pages: int = 1,
        since: str | None = None
    ) -> list[dict[str, Any]]:

        jobs = []

        for page_jobs in self.iter_job_pages(
            limit=limit,
            max_pages=max_pages,
            since=since
        ):
            jobs.extend(page_jobs)

        return jobs


if __name__ == "__main__":

    logging.basicConfig(level=logging.INFO)

    collector = WorkingStudentJobsCollector()

    jobs = collector.fetch_jobs(
        limit=100,
        max_pages=2
    )

    print(f"\nTotal jobs fetched: {len(jobs)}")
