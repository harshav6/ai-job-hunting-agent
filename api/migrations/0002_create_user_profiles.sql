-- Migration number: 0002 	 2026-12-15T12:43:53.376Z

-- User profile
CREATE TABLE user_profiles (
    user_id TEXT PRIMARY KEY,
    university TEXT,
    degree TEXT,
    field_of_study TEXT,
    study_level TEXT,
    graduation_year INTEGER,
    experience_years REAL DEFAULT 0,
    bio TEXT,
    cv_file_key TEXT,
    created_at TEXT DEFAULT CURRENT_TIMESTAMP,
    updated_at TEXT DEFAULT CURRENT_TIMESTAMP,
    FOREIGN KEY (user_id) REFERENCES user(id) ON DELETE CASCADE
);

-- User technical and professional skills
CREATE TABLE user_skills (
    id TEXT PRIMARY KEY,
    user_id TEXT NOT NULL,
    skill_name TEXT NOT NULL,
    proficiency TEXT,
    created_at TEXT DEFAULT CURRENT_TIMESTAMP,
    FOREIGN KEY (user_id) REFERENCES user(id) ON DELETE CASCADE,
    UNIQUE (user_id, skill_name)
);

-- Job preferences
CREATE TABLE user_preferences (
    user_id TEXT PRIMARY KEY,
    job_types TEXT DEFAULT '[]',
    preferred_locations TEXT DEFAULT '[]',
    work_modes TEXT DEFAULT '[]',
    preferred_fields TEXT DEFAULT '[]',
    german_level TEXT,
    english_level TEXT,
    notifications_enabled INTEGER DEFAULT 1,
    created_at TEXT DEFAULT CURRENT_TIMESTAMP,
    updated_at TEXT DEFAULT CURRENT_TIMESTAMP,
    FOREIGN KEY (user_id) REFERENCES user(id) ON DELETE CASCADE
);

-- Additional languages
CREATE TABLE user_languages (
    id TEXT PRIMARY KEY,
    user_id TEXT NOT NULL,
    language TEXT NOT NULL,
    proficiency TEXT NOT NULL,
    FOREIGN KEY (user_id) REFERENCES user(id) ON DELETE CASCADE,
    UNIQUE (user_id, language)
);

CREATE INDEX idx_user_skills_user ON user_skills(user_id);
CREATE INDEX idx_user_languages_user ON user_languages(user_id);
