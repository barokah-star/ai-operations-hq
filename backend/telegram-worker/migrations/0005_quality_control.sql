-- AI Operations HQ: acceptance criteria and auditable QC reviews
ALTER TABLE tasks ADD COLUMN acceptance_criteria TEXT;

CREATE TABLE IF NOT EXISTS task_reviews (
  id TEXT PRIMARY KEY,
  task_id TEXT NOT NULL,
  run_id TEXT,
  outcome TEXT NOT NULL
    CHECK (outcome IN ('PASS', 'FAIL', 'NEEDS_OWNER_REVIEW', 'BLOCKED')),
  review_method TEXT NOT NULL DEFAULT 'DETERMINISTIC_BASELINE',
  criteria_snapshot TEXT,
  evidence TEXT NOT NULL,
  reviewer TEXT NOT NULL DEFAULT 'SYSTEM',
  created_at TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ', 'now')),
  FOREIGN KEY (task_id) REFERENCES tasks(id),
  FOREIGN KEY (run_id) REFERENCES task_runs(id)
);

CREATE INDEX IF NOT EXISTS idx_task_reviews_task
  ON task_reviews(task_id, created_at DESC);
