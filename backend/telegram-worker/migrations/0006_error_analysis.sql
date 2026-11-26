-- AI Operations HQ: structured incident records for deterministic error analysis
CREATE TABLE IF NOT EXISTS task_incidents (
  id TEXT PRIMARY KEY,
  task_id TEXT NOT NULL,
  run_id TEXT,
  category TEXT NOT NULL,
  suspected_cause TEXT NOT NULL,
  confidence TEXT NOT NULL CHECK (confidence IN ('LOW', 'MEDIUM', 'HIGH')),
  evidence TEXT NOT NULL,
  recommended_action TEXT NOT NULL,
  created_at TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ', 'now')),
  FOREIGN KEY (task_id) REFERENCES tasks(id),
  FOREIGN KEY (run_id) REFERENCES task_runs(id)
);

CREATE INDEX IF NOT EXISTS idx_task_incidents_task
  ON task_incidents(task_id, created_at DESC);
