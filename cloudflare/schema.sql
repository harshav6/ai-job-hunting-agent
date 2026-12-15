
CREATE TABLE IF NOT EXISTS sync_progress (
    id INTEGER PRIMARY KEY CHECK (id = 1),
    sync_type TEXT NOT NULL,
    next_url TEXT,
    since_timestamp TEXT,
    started_at TEXT NOT NULL,
    updated_at TEXT NOT NULL
);