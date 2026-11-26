-- AI Operations HQ: auditable verification evidence
CREATE TABLE IF NOT EXISTS task_verifications (
  id TEXT PRIMARY KEY,
  task_id TEXT NOT NULL,
  repair_attempt_id TEXT,
  run_id TEXT,
  outcome TEXT NOT NULL CHECK (outcome IN ('PASS', 'FAIL', 'BLOCKED', 'NEEDS_OWNER_REVIEW')),
  verification_method TEXT NOT NULL,
  evidence TEXT NOT NULL,
  created_at TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ', 'now')),
  FOREIGN KEY (task_id) REFERENCES tasks(id),
  FOREIGN KEY (repair_attempt_id) REFERENCES task_repair_attempts(id),
  FOREIGN KEY (run_id) REFERENCES task_runs(id)
);

CREATE INDEX IF NOT EXISTS idx_task_verifications_task
  ON task_verifications(task_id, created_at DESC);
