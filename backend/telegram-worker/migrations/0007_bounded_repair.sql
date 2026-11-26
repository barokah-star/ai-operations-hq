-- AI Operations HQ: bounded and auditable repair proposals
CREATE TABLE IF NOT EXISTS task_repair_attempts (
  id TEXT PRIMARY KEY,
  task_id TEXT NOT NULL,
  incident_id TEXT NOT NULL,
  attempt_number INTEGER NOT NULL CHECK (attempt_number BETWEEN 1 AND 3),
  diagnosis TEXT NOT NULL,
  proposed_action TEXT NOT NULL,
  status TEXT NOT NULL DEFAULT 'PROPOSED'
    CHECK (status IN ('PROPOSED', 'APPLIED', 'VERIFIED', 'FAILED', 'BLOCKED')),
  verification_evidence TEXT,
  created_at TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ', 'now')),
  updated_at TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ', 'now')),
  FOREIGN KEY (task_id) REFERENCES tasks(id),
  FOREIGN KEY (incident_id) REFERENCES task_incidents(id),
  UNIQUE (task_id, attempt_number)
);

CREATE INDEX IF NOT EXISTS idx_task_repair_attempts_task
  ON task_repair_attempts(task_id, attempt_number DESC);
