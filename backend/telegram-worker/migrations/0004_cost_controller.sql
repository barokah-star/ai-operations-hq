-- AI Operations HQ: provider usage and explicit spending guard
CREATE TABLE IF NOT EXISTS provider_usage (
  id TEXT PRIMARY KEY,
  task_id TEXT NOT NULL,
  run_id TEXT NOT NULL,
  workspace TEXT NOT NULL,
  provider TEXT NOT NULL,
  model TEXT NOT NULL,
  input_tokens INTEGER,
  output_tokens INTEGER,
  estimated_cost_usd REAL,
  cost_currency TEXT NOT NULL DEFAULT 'USD',
  usage_status TEXT NOT NULL DEFAULT 'RECORDED'
    CHECK (usage_status IN ('RECORDED', 'ESTIMATED', 'RECONCILED')),
  created_at TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ', 'now')),
  FOREIGN KEY (task_id) REFERENCES tasks(id),
  FOREIGN KEY (run_id) REFERENCES task_runs(id)
);

CREATE TABLE IF NOT EXISTS cost_policy (
  id INTEGER PRIMARY KEY CHECK (id = 1),
  paid_execution_enabled INTEGER NOT NULL DEFAULT 0
    CHECK (paid_execution_enabled IN (0, 1)),
  monthly_budget_usd REAL NOT NULL DEFAULT 0 CHECK (monthly_budget_usd >= 0),
  updated_at TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ', 'now'))
);

INSERT OR IGNORE INTO cost_policy (id, paid_execution_enabled, monthly_budget_usd)
VALUES (1, 0, 0);

CREATE INDEX IF NOT EXISTS idx_provider_usage_created
  ON provider_usage(created_at DESC);
CREATE INDEX IF NOT EXISTS idx_provider_usage_workspace
  ON provider_usage(workspace, created_at DESC);
