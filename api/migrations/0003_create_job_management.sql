
CREATE TABLE saved_jobs (
    user_id TEXT NOT NULL,
    job_id TEXT NOT NULL,
    saved_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,

    PRIMARY KEY (user_id, job_id),

    FOREIGN KEY (user_id)
        REFERENCES user(id)
        ON DELETE CASCADE
);

CREATE TABLE applications (
    id TEXT PRIMARY KEY,
    user_id TEXT NOT NULL,
    job_id TEXT NOT NULL,

    status TEXT NOT NULL DEFAULT 'applied',
    applied_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
    notes TEXT,

    created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
    updated_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,

    UNIQUE (user_id, job_id),

    FOREIGN KEY (user_id)
        REFERENCES user(id)
        ON DELETE CASCADE
);

CREATE INDEX idx_saved_jobs_user
ON saved_jobs(user_id);

CREATE INDEX idx_applications_user
ON applications(user_id);

CREATE INDEX idx_applications_status
ON applications(user_id, status);
