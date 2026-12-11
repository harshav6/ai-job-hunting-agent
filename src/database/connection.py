
from pathlib import Path

from sqlalchemy import create_engine
from sqlalchemy.orm import sessionmaker

from src.database.models import Base


# Project root
PROJECT_ROOT = Path(__file__).resolve().parents[2]

# Database directory
DATA_DIR = PROJECT_ROOT / "data"
DATA_DIR.mkdir(parents=True, exist_ok=True)

# SQLite database
DATABASE_URL = f"sqlite:///{DATA_DIR / 'jobs.db'}"

engine = create_engine(
    DATABASE_URL,
    connect_args={"check_same_thread": False},
    echo=False
)

SessionLocal = sessionmaker(
    bind=engine,
    autoflush=False,
    autocommit=False
)


def init_db():
    """Create database tables if they don't exist."""
    Base.metadata.create_all(bind=engine)
    print("Database initialized successfully.")
