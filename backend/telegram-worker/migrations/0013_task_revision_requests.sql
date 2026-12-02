CREATE TABLE IF NOT EXISTS task_revision_requests (
  id TEXT PRIMARY KEY,
  task_id TEXT NOT NULL REFERENCES tasks(id) ON DELETE CASCADE,
  owner_chat_id TEXT NOT NULL,
  prior_run_id TEXT,
  reason TEXT NOT NULL,
  revision_number INTEGER NOT NULL,
  status TEXT NOT NULL DEFAULT 'OPEN' CHECK (status IN ('OPEN','IN_PROGRESS','RESOLVED','CANCELLED')),
  created_at TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ', 'now')),
  resolved_at TEXT,
  UNIQUE(task_id, revision_number)
);
CREATE INDEX IF NOT EXISTS idx_task_revision_requests_task ON task_revision_requests(task_id, revision_number DESC);
