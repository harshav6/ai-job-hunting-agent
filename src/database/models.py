from sqlalchemy import Column, String, Text, JSON, Integer, ForeignKey
from sqlalchemy.orm import declarative_base

Base = declarative_base()

class Job(Base):
    __tablename__ = "jobs"

    # Primary key from WorkingStudentJobs
    id = Column(String(36), primary_key=True)

    # Basic information
    title = Column(String(500), nullable=False)

    # Company
    company_name = Column(String(255))
    company_slug = Column(String(255))
    company_website = Column(String(255))
    company_logo = Column(Text)

    # Location
    city = Column(String(255))
    city_slug = Column(String(255))
    state = Column(String(255))
    state_code = Column(String(10))
    country_code = Column(String(5))
    postal_code = Column(String(20))
    latitude = Column(String(30))
    longitude = Column(String(30))

    # Job classification
    types = Column(JSON)
    field = Column(String(100))
    sub_field = Column(String(100))

    # Work details
    working_mode = Column(String(50))

    salary = Column(JSON)
    skills = Column(JSON)
    languages = Column(JSON)
    details = Column(JSON)

    # Dates
    posted_at = Column(String(50))
    first_seen_at = Column(String(50))
    expires_at = Column(String(50))
    discovered_at = Column(String(50), nullable=False)

    # URLs
    job_url = Column(Text)
    apply_url = Column(Text)

    # Original API response
    raw_json = Column(Text, nullable=False)



class SyncState(Base):
    __tablename__ = "sync_state"

    key = Column(String(100), primary_key=True)
    value = Column(Text)
    updated_at = Column(String(50), nullable=False)



class Notification(Base):
    __tablename__ = "notifications"

    # One notification per job.
    job_id = Column(
        String(36),
        ForeignKey("jobs.id"),
        primary_key=True
    )

    status = Column(
        String(20),
        nullable=False,
        default="pending",
        index=True
    )

    attempts = Column(Integer, default=0, nullable=False)

    last_error = Column(Text, nullable=True)

    created_at = Column(String(50), nullable=False)

    sent_at = Column(String(50), nullable=True)
