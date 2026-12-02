CREATE TABLE IF NOT EXISTS task_retry_attempts (
  id TEXT PRIMARY KEY,
  task_id TEXT NOT NULL REFERENCES tasks(id) ON DELETE CASCADE,
  owner_chat_id TEXT NOT NULL,
  attempt_number INTEGER NOT NULL,
  prior_run_id TEXT,
  reason TEXT NOT NULL,
  status TEXT NOT NULL DEFAULT 'REQUESTED' CHECK (status IN ('REQUESTED','SUCCEEDED','FAILED','BLOCKED','CANCELLED')),
  created_at TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ', 'now')),
  UNIQUE(task_id, attempt_number)
);
CREATE INDEX IF NOT EXISTS idx_task_retry_attempts_task ON task_retry_attempts(task_id, attempt_number DESC);
