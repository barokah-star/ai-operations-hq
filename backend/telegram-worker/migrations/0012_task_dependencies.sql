CREATE TABLE IF NOT EXISTS task_dependencies (
  id TEXT PRIMARY KEY,
  owner_chat_id TEXT NOT NULL,
  parent_task_id TEXT NOT NULL REFERENCES tasks(id) ON DELETE CASCADE,
  child_task_id TEXT NOT NULL REFERENCES tasks(id) ON DELETE CASCADE,
  dependency_type TEXT NOT NULL DEFAULT 'BLOCKS_COMPLETION' CHECK (dependency_type IN ('BLOCKS_COMPLETION')),
  created_at TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ', 'now')),
  UNIQUE(parent_task_id, child_task_id),
  CHECK(parent_task_id <> child_task_id)
);
CREATE INDEX IF NOT EXISTS idx_task_dependencies_parent ON task_dependencies(owner_chat_id, parent_task_id);
CREATE INDEX IF NOT EXISTS idx_task_dependencies_child ON task_dependencies(owner_chat_id, child_task_id);
