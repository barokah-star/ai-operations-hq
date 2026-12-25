-- Scheduler foundation: recurring task materialization only.
-- Scheduled occurrences create task records; they never dispatch or execute AI work.

CREATE TABLE IF NOT EXISTS schedules (
  id TEXT PRIMARY KEY,
  owner_chat_id TEXT NOT NULL,
  workspace TEXT NOT NULL CHECK (workspace IN ('HQ', 'PRB', 'NARA')),
  instruction TEXT NOT NULL CHECK (length(trim(instruction)) BETWEEN 1 AND 4000),
  interval_minutes INTEGER NOT NULL CHECK (interval_minutes BETWEEN 5 AND 10080 AND interval_minutes % 5 = 0),
  status TEXT NOT NULL DEFAULT 'PAUSED' CHECK (status IN ('PAUSED', 'ACTIVE', 'COMPLETED')),
  next_run_at TEXT NOT NULL,
  last_run_at TEXT,
  created_by TEXT NOT NULL DEFAULT 'OWNER' CHECK (created_by = 'OWNER'),
  created_at TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ', 'now')),
  updated_at TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ', 'now'))
);

CREATE INDEX IF NOT EXISTS idx_schedules_due
  ON schedules(status, next_run_at);

CREATE TABLE IF NOT EXISTS schedule_occurrences (
  id TEXT PRIMARY KEY,
  schedule_id TEXT NOT NULL REFERENCES schedules(id) ON DELETE RESTRICT,
  task_id TEXT NOT NULL UNIQUE REFERENCES tasks(id) ON DELETE RESTRICT,
  scheduled_for TEXT NOT NULL,
  created_at TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ', 'now')),
  UNIQUE(schedule_id, scheduled_for)
);

CREATE TABLE IF NOT EXISTS schedule_events (
  id TEXT PRIMARY KEY,
  schedule_id TEXT NOT NULL REFERENCES schedules(id) ON DELETE RESTRICT,
  event_type TEXT NOT NULL CHECK (event_type IN ('CREATED', 'ACTIVATED', 'PAUSED', 'TASK_MATERIALIZED')),
  actor_type TEXT NOT NULL CHECK (actor_type IN ('OWNER', 'SCHEDULER')),
  details_json TEXT NOT NULL DEFAULT '{}' CHECK (json_valid(details_json) AND json_type(details_json) = 'object' AND length(details_json) <= 2000),
  created_at TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ', 'now'))
);

CREATE TRIGGER IF NOT EXISTS trg_schedule_occurrences_no_update
BEFORE UPDATE ON schedule_occurrences BEGIN
  SELECT RAISE(ABORT, 'schedule occurrences are immutable');
END;
CREATE TRIGGER IF NOT EXISTS trg_schedule_occurrences_no_delete
BEFORE DELETE ON schedule_occurrences BEGIN
  SELECT RAISE(ABORT, 'schedule occurrences are immutable');
END;
CREATE TRIGGER IF NOT EXISTS trg_schedule_events_no_update
BEFORE UPDATE ON schedule_events BEGIN
  SELECT RAISE(ABORT, 'schedule events are append-only');
END;
CREATE TRIGGER IF NOT EXISTS trg_schedule_events_no_delete
BEFORE DELETE ON schedule_events BEGIN
  SELECT RAISE(ABORT, 'schedule events are append-only');
END;
CREATE TRIGGER IF NOT EXISTS trg_schedule_identity_immutable
BEFORE UPDATE OF owner_chat_id, workspace, instruction, interval_minutes, created_by, created_at ON schedules BEGIN
  SELECT RAISE(ABORT, 'schedule definition is immutable; create a new schedule');
END;
