-- AI Operations HQ: initial persistent task storage
-- Apply with: wrangler d1 migrations apply ai-operations-hq-db --remote

CREATE TABLE IF NOT EXISTS tasks (
  id TEXT PRIMARY KEY,
  workspace TEXT NOT NULL DEFAULT 'HQ'
    CHECK (workspace IN ('HQ', 'PRB', 'NARA')),
  title TEXT NOT NULL,
  instruction TEXT NOT NULL,
  status TEXT NOT NULL DEFAULT 'CREATED'
    CHECK (status IN (
      'CREATED',
      'READY',
      'IN_PROGRESS',
      'WAITING_INPUT',
      'REVISION',
      'COMPLETED',
      'FAILED',
      'CANCELLED'
    )),
  priority TEXT NOT NULL DEFAULT 'NORMAL'
    CHECK (priority IN ('LOW', 'NORMAL', 'HIGH', 'URGENT')),
  owner_chat_id TEXT NOT NULL,
  source TEXT NOT NULL DEFAULT 'TELEGRAM',
  created_at TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ', 'now')),
  updated_at TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ', 'now'))
);

CREATE INDEX IF NOT EXISTS idx_tasks_created_at
  ON tasks(created_at DESC);

CREATE INDEX IF NOT EXISTS idx_tasks_status
  ON tasks(status);

CREATE INDEX IF NOT EXISTS idx_tasks_workspace
  ON tasks(workspace);
