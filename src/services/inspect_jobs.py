
import json
from collections import Counter

from src.database.connection import SessionLocal
from src.database.models import Job


def main():
    with SessionLocal() as session:
        jobs = session.query(Job).all()

    print(f"\nTotal jobs in database: {len(jobs)}")

    job_types = Counter()
    work_modes = Counter()
    fields = Counter()
    german_levels = Counter()
    english_levels = Counter()
    cities = Counter()

    for job in jobs:
        raw = json.loads(job.raw_json)

        job_types.update(raw.get("types") or [])
        work_modes.update([job.working_mode or "Unknown"])
        fields.update([job.field or "Unknown"])
        cities.update([job.city or "Unknown"])

        languages = raw.get("languages") or {}
        german_levels.update([languages.get("german", "Unknown")])
        english_levels.update([languages.get("english", "Unknown")])

    print("\nJob types:", job_types)
    print("\nWork modes:", work_modes)
    print("\nFields:", fields)
    print("\nGerman requirements:", german_levels)
    print("\nEnglish requirements:", english_levels)
    print("\nTop 20 cities:", cities.most_common(20))


if __name__ == "__main__":
    main()
