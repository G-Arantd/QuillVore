CREATE TABLE IF NOT EXISTS schedules (
    id TEXT PRIMARY KEY,
    title TEXT NOT NULL CHECK (length(trim(title)) BETWEEN 1 AND 120),
    default_goal_minutes INTEGER NOT NULL DEFAULT 0 CHECK (default_goal_minutes BETWEEN 0 AND 1440),
    icon TEXT,
    color TEXT,
    created_at INTEGER NOT NULL DEFAULT (unixepoch()),
    updated_at INTEGER NOT NULL DEFAULT (unixepoch())
);

CREATE TABLE IF NOT EXISTS work_days (
    id TEXT PRIMARY KEY,
    schedule_id TEXT NOT NULL,
    date TEXT NOT NULL CHECK (length(date) = 10),
    custom_goal_minutes INTEGER CHECK (
        custom_goal_minutes IS NULL
        OR custom_goal_minutes BETWEEN 0 AND 1440
    ),
    created_at INTEGER NOT NULL DEFAULT (unixepoch()),
    updated_at INTEGER NOT NULL DEFAULT (unixepoch()),
    UNIQUE (schedule_id, date),
    FOREIGN KEY (schedule_id) REFERENCES schedules (id) ON DELETE CASCADE
);

CREATE TABLE IF NOT EXISTS time_entries (
    id TEXT PRIMARY KEY,
    work_day_id TEXT NOT NULL,
    start_time TEXT NOT NULL CHECK (length(start_time) = 5),
    end_time TEXT NOT NULL CHECK (length(end_time) = 5 AND end_time > start_time),
    created_at INTEGER NOT NULL DEFAULT (unixepoch()),
    updated_at INTEGER NOT NULL DEFAULT (unixepoch()),
    FOREIGN KEY (work_day_id) REFERENCES work_days (id) ON DELETE CASCADE
);

CREATE INDEX IF NOT EXISTS idx_work_days_schedule_date
    ON work_days (schedule_id, date DESC);

CREATE INDEX IF NOT EXISTS idx_time_entries_work_day_start
    ON time_entries (work_day_id, start_time ASC);

CREATE TRIGGER IF NOT EXISTS schedules_updated_at
AFTER UPDATE ON schedules
FOR EACH ROW
WHEN NEW.updated_at = OLD.updated_at
BEGIN
    UPDATE schedules SET updated_at = unixepoch() WHERE id = OLD.id;
END;

CREATE TRIGGER IF NOT EXISTS work_days_updated_at
AFTER UPDATE ON work_days
FOR EACH ROW
WHEN NEW.updated_at = OLD.updated_at
BEGIN
    UPDATE work_days SET updated_at = unixepoch() WHERE id = OLD.id;
END;

CREATE TRIGGER IF NOT EXISTS time_entries_updated_at
AFTER UPDATE ON time_entries
FOR EACH ROW
WHEN NEW.updated_at = OLD.updated_at
BEGIN
    UPDATE time_entries SET updated_at = unixepoch() WHERE id = OLD.id;
END;
