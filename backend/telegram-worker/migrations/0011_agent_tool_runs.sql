CREATE TABLE IF NOT EXISTS agent_tool_runs (
  id TEXT PRIMARY KEY,
  task_id TEXT NOT NULL REFERENCES tasks(id) ON DELETE CASCADE,
  owner_chat_id TEXT NOT NULL,
  tool_name TEXT NOT NULL,
  input_summary TEXT NOT NULL,
  outcome TEXT NOT NULL CHECK (outcome IN ('SUCCEEDED', 'FAILED', 'BLOCKED')),
  result_summary TEXT,
  created_at TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ', 'now'))
);
CREATE INDEX IF NOT EXISTS idx_agent_tool_runs_task ON agent_tool_runs(task_id, created_at DESC);
