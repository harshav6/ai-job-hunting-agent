
from datetime import datetime, timezone

from src.database.connection import SessionLocal
from src.database.models import SyncState


def get_sync_value(key: str) -> str | None:
    with SessionLocal() as session:
        state = session.get(SyncState, key)
        return state.value if state else None


def set_sync_value(key: str, value: str) -> None:
    with SessionLocal() as session:
        try:
            state = session.get(SyncState, key)

            if state is None:
                state = SyncState(
                    key=key,
                    value=value,
                    updated_at=datetime.now(timezone.utc).isoformat()
                )
                session.add(state)
            else:
                state.value = value
                state.updated_at = datetime.now(timezone.utc).isoformat()

            session.commit()

        except Exception:
            session.rollback()
            raise


def initialize_full_sync_timestamp() -> None:
    """
    The database already contains the initial full job collection.
    Start the daily full-sync timer without repeating that collection.
    """
    if get_sync_value("last_full_sync") is None:
        set_sync_value(
            "last_full_sync",
            datetime.now(timezone.utc).isoformat()
        )
