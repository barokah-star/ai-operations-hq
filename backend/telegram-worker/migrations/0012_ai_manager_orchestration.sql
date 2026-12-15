-- Add parent/child task relationships for AI Manager's bounded orchestration plans.
ALTER TABLE tasks ADD COLUMN parent_task_id TEXT REFERENCES tasks(id);
ALTER TABLE tasks ADD COLUMN plan_order INTEGER;
ALTER TABLE tasks ADD COLUMN task_kind TEXT NOT NULL DEFAULT 'STANDARD'
  CHECK (task_kind IN ('STANDARD', 'SUBTASK'));
CREATE INDEX IF NOT EXISTS idx_tasks_parent_order
  ON tasks(parent_task_id, plan_order);
