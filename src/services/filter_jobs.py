
import json
import math
import re

from src.database.connection import SessionLocal
from src.database.models import Job


PADERBORN_LAT = 51.7189
PADERBORN_LON = 8.7575
MAX_DISTANCE_KM = 100

ALLOWED_JOB_TYPES = {
    "working_student",
    "internship",
    "thesis",
    "master_thesis",
}

# Technical keywords. Whole-word matching is used below.
TECH_KEYWORDS = [
    "artificial intelligence",
    "machine learning",
    "deep learning",
    "data science",
    "data analytics",
    "data engineering",
    "software development",
    "software engineer",
    "software developer",
    "backend",
    "frontend",
    "full stack",
    "python",
    "java",
    "sql",
    "nlp",
    "llm",
    "generative ai",
    "computer vision",
    "cloud computing",
    "devops",
    "cyber security",
    "cybersecurity",
    "data analyst",
    "programming",
    "ki-entwicklung",
    "ki-agenten",
    "informatik",
    "softwareentwicklung",
    "datenanalyse",
    "datenwissenschaft",
    "it-entwicklung",
    "webentwicklung",
]


def calculate_distance(lat, lon):
    if lat is None or lon is None:
        return None

    try:
        lat1 = math.radians(PADERBORN_LAT)
        lon1 = math.radians(PADERBORN_LON)
        lat2 = math.radians(float(lat))
        lon2 = math.radians(float(lon))

        dlat = lat2 - lat1
        dlon = lon2 - lon1

        a = (
            math.sin(dlat / 2) ** 2
            + math.cos(lat1)
            * math.cos(lat2)
            * math.sin(dlon / 2) ** 2
        )

        return 6371 * 2 * math.asin(math.sqrt(a))

    except (ValueError, TypeError):
        return None


def contains_keyword(text, keyword):
    pattern = (
        r"(?<!\w)"
        + re.escape(keyword.lower())
        + r"(?!\w)"
    )

    return re.search(pattern, text, flags=re.IGNORECASE) is not None


def get_technical_matches(job, raw):
    title = (job.title or "").lower()
    sub_field = (job.sub_field or "").lower()

    skills = raw.get("skills") or []

    skills_text = " ".join(
        str(skill) for skill in skills
    ).lower()

    searchable_text = " ".join([
        title,
        sub_field,
        skills_text,
    ])

    return [
        keyword
        for keyword in TECH_KEYWORDS
        if contains_keyword(searchable_text, keyword)
    ]


def get_job_type_label(job_types, title=""):
    title_lower = (title or "").lower()

    labels = []

    if "working_student" in job_types:
        labels.append("Werkstudent")

    if "internship" in job_types:
        labels.append("Internship")

    if (
        "thesis" in job_types
        or "master_thesis" in job_types
        or "thesis" in title_lower
        or "masterarbeit" in title_lower
        or "abschlussarbeit" in title_lower
    ):
        labels.append("Master's Thesis")

    return " / ".join(labels) if labels else "Other"


def is_allowed_job_type(job_types, title):
    title_lower = (title or "").lower()

    thesis_title = any(
        term in title_lower
        for term in [
            "thesis",
            "masterarbeit",
            "abschlussarbeit",
        ]
    )

    return (
        bool(job_types.intersection(ALLOWED_JOB_TYPES))
        or thesis_title
    )


def filter_jobs(job_ids=None):

    with SessionLocal() as session:

        if job_ids is None:
            jobs = session.query(Job).all()

        elif not job_ids:
            print("No new jobs to filter.")

            return {
                "best_matches": [],
                "other_matches": [],
                "review_jobs": [],
            }

        else:
            # Query in batches to avoid SQLite parameter limits.
            jobs = []

            for start in range(0, len(job_ids), 500):
                batch = job_ids[start:start + 500]

                batch_jobs = (
                    session.query(Job)
                    .filter(Job.id.in_(batch))
                    .all()
                )

                jobs.extend(batch_jobs)

    best_matches = []
    other_matches = []
    review_jobs = []

    for job in jobs:

        raw = json.loads(job.raw_json)

        # 1. Job type
        job_types = set(raw.get("types") or [])

        if not is_allowed_job_type(job_types, job.title):
            continue

        # 2. Technical relevance
        matched_keywords = get_technical_matches(job, raw)

        if not matched_keywords:
            continue

        location = raw.get("location") or {}

        country = (
            location.get("country_code") or ""
        ).upper()

        mode = (job.working_mode or "").lower()

        # 3. Location and work mode
        distance = calculate_distance(
            job.latitude,
            job.longitude
        )

        location_label = ""

        if mode == "remote":

            if country != "DE":
                review_jobs.append(
                    (job, "Remote country unconfirmed")
                )
                continue

            location_label = "Remote - Germany"

        elif mode in {"onsite", "hybrid"}:

            if country != "DE":
                continue

            if distance is None:
                review_jobs.append(
                    (job, "Missing coordinates")
                )
                continue

            if distance > MAX_DISTANCE_KM:
                continue

            location_label = (
                f"{distance:.1f} km from Paderborn"
            )

        else:
            continue

        # 4. Language requirements
        languages = raw.get("languages") or {}

        german = languages.get("german", "unknown")
        english = languages.get("english", "unknown")

        language_flexible = german in {
            "optional",
            "not_required",
        }

        # 5. Job type classification
        is_working_student = (
            "working_student" in job_types
        )

        result = {
            "job": job,
            "distance": distance,
            "location": location_label,
            "keywords": matched_keywords,
            "german": german,
            "english": english,
            "language_flexible": language_flexible,
            "is_working_student": is_working_student,
            "job_type": get_job_type_label(
                job_types,
                job.title
            ),
        }

        if language_flexible:
            best_matches.append(result)
        else:
            other_matches.append(result)

    # Prioritize Werkstudent jobs, then distance.
    def sort_key(item):
        return (
            not item["is_working_student"],
            item["distance"]
            if item["distance"] is not None
            else float("inf"),
        )

    best_matches.sort(key=sort_key)
    other_matches.sort(key=sort_key)

    print("\n========== FILTER SUMMARY ==========")
    print(f"Jobs processed: {len(jobs)}")
    print(f"Best matches: {len(best_matches)}")
    print(f"Other relevant jobs: {len(other_matches)}")
    print(f"Jobs needing location review: {len(review_jobs)}")

    print("\n========== BEST MATCHES ==========")
    print("Technical + German optional/not required")

    display_results(best_matches, 20)

    print("\n========== OTHER RELEVANT JOBS ==========")
    print("Technical + German required/unknown")

    display_results(other_matches, 20)

    print("\n========== LOCATION REVIEW ==========")

    for job, reason in review_jobs[:15]:
        print(
            f"{job.title} | "
            f"{job.company_name} | "
            f"{reason}"
        )

    print("\nOriginal database unchanged.")

    return {
        "best_matches": best_matches,
        "other_matches": other_matches,
        "review_jobs": review_jobs,
    }


def display_results(results, limit):

    for item in results[:limit]:

        job = item["job"]

        print("\n" + "-" * 55)
        print(f"Title: {job.title}")
        print(f"Company: {job.company_name}")
        print(f"Type: {item['job_type']}")
        print(f"Location: {job.city or 'Unknown'}")
        print(f"Distance: {item['location']}")
        print(f"Work mode: {job.working_mode}")
        print(f"German: {item['german']}")
        print(f"English: {item['english']}")

        print(
            "Matched keywords: "
            + ", ".join(item["keywords"][:5])
        )

        print(f"URL: {job.job_url}")


if __name__ == "__main__":
    filter_jobs()
