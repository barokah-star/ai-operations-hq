-- Workflow & Orchestration foundation for AI Operations HQ.
-- Adds explicit workflow grouping, dependency graph, assignment history, and audit events.
-- Metadata only: no scheduler, automatic retries, agent execution, or provider calls.

CREATE TABLE IF NOT EXISTS workflow_runs (
  id TEXT PRIMARY KEY,
  root_task_id TEXT NOT NULL REFERENCES tasks(id) ON DELETE RESTRICT,
  workspace TEXT NOT NULL CHECK (workspace IN ('HQ', 'PRB', 'NARA')),
  status TEXT NOT NULL DEFAULT 'PLANNED'
    CHECK (status IN ('PLANNED', 'READY', 'RUNNING', 'WAITING_OWNER', 'COMPLETED', 'FAILED', 'CANCELLED')),
  created_by TEXT NOT NULL DEFAULT 'OWNER',
  plan_version INTEGER NOT NULL DEFAULT 1 CHECK (plan_version >= 1),
  metadata_json TEXT NOT NULL DEFAULT '{}'
    CHECK (json_valid(metadata_json) AND json_type(metadata_json) = 'object' AND length(metadata_json) <= 5000),
  started_at TEXT,
  completed_at TEXT,
  created_at TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ', 'now')),
  updated_at TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ', 'now'))
);

CREATE TABLE IF NOT EXISTS workflow_run_tasks (
  workflow_id TEXT NOT NULL REFERENCES workflow_runs(id) ON DELETE RESTRICT,
  task_id TEXT NOT NULL REFERENCES tasks(id) ON DELETE RESTRICT,
  task_role TEXT NOT NULL CHECK (task_role IN ('ROOT', 'SUBTASK')),
  step_order INTEGER NOT NULL CHECK (step_order >= 0),
  added_at TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ', 'now')),
  PRIMARY KEY (workflow_id, task_id),
  UNIQUE (workflow_id, step_order),
  UNIQUE (workflow_id, task_id, task_role)
);

CREATE UNIQUE INDEX IF NOT EXISTS idx_workflow_runs_one_open_per_root
  ON workflow_runs(root_task_id)
  WHERE status IN ('PLANNED', 'READY', 'RUNNING', 'WAITING_OWNER');

CREATE INDEX IF NOT EXISTS idx_workflow_runs_workspace_status
  ON workflow_runs(workspace, status, created_at DESC);
CREATE INDEX IF NOT EXISTS idx_workflow_run_tasks_task
  ON workflow_run_tasks(task_id, workflow_id);
  
CREATE TABLE IF NOT EXISTS task_dependencies (
  id TEXT PRIMARY KEY,
  workflow_id TEXT NOT NULL,
  task_id TEXT NOT NULL,
  depends_on_task_id TEXT NOT NULL,
  dependency_type TEXT NOT NULL DEFAULT 'FINISH_TO_START'
    CHECK (dependency_type IN ('FINISH_TO_START')),
  created_by TEXT NOT NULL DEFAULT 'AI_MANAGER',
  created_at TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ', 'now')),
  CHECK (task_id <> depends_on_task_id),
  UNIQUE (workflow_id, task_id, depends_on_task_id),
  FOREIGN KEY (workflow_id, task_id)
    REFERENCES workflow_run_tasks(workflow_id, task_id) ON DELETE RESTRICT,
  FOREIGN KEY (workflow_id, depends_on_task_id)
    REFERENCES workflow_run_tasks(workflow_id, task_id) ON DELETE RESTRICT
);

CREATE INDEX IF NOT EXISTS idx_task_dependencies_task
  ON task_dependencies(workflow_id, task_id);
CREATE INDEX IF NOT EXISTS idx_task_dependencies_blocker
  ON task_dependencies(workflow_id, depends_on_task_id);

CREATE TABLE IF NOT EXISTS task_assignment_events (
  id TEXT PRIMARY KEY,
  task_id TEXT NOT NULL REFERENCES tasks(id) ON DELETE RESTRICT,
  previous_agent_id TEXT REFERENCES agents(id) ON DELETE RESTRICT,
  new_agent_id TEXT REFERENCES agents(id) ON DELETE RESTRICT,
  actor_type TEXT NOT NULL CHECK (actor_type IN ('OWNER', 'AI_MANAGER', 'SYSTEM')),
  actor_id TEXT NOT NULL DEFAULT '',
  reason TEXT NOT NULL DEFAULT '' CHECK (length(reason) <= 1000),
  created_at TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ', 'now'))
);

CREATE TABLE IF NOT EXISTS workflow_events (
  id TEXT PRIMARY KEY,
  workflow_id TEXT NOT NULL REFERENCES workflow_runs(id) ON DELETE RESTRICT,
  event_type TEXT NOT NULL CHECK (event_type IN (
    'CREATED', 'PLAN_UPDATED', 'TASK_ADDED', 'TASK_DISPATCHED', 'DEPENDENCY_ADDED',
    'READY', 'STARTED', 'WAITING_OWNER', 'OWNER_APPROVED',
    'OWNER_REJECTED', 'TASK_COMPLETED', 'TASK_FAILED',
    'RETRY_REQUESTED', 'COMPLETED', 'FAILED', 'CANCELLED'
  )),
  actor_type TEXT NOT NULL CHECK (actor_type IN ('OWNER', 'AGENT', 'AI_MANAGER', 'SYSTEM')),
  actor_id TEXT NOT NULL DEFAULT '',
  details_json TEXT NOT NULL DEFAULT '{}'
    CHECK (json_valid(details_json) AND json_type(details_json) = 'object' AND length(details_json) <= 4000),
  created_at TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ', 'now'))
);

CREATE INDEX IF NOT EXISTS idx_task_assignment_events_task
  ON task_assignment_events(task_id, created_at DESC);
CREATE INDEX IF NOT EXISTS idx_workflow_events_run
  ON workflow_events(workflow_id, created_at DESC);

-- Workflow must inherit the root task's workspace.
CREATE TRIGGER IF NOT EXISTS trg_workflow_runs_workspace_matches_root
BEFORE INSERT ON workflow_runs
WHEN NOT EXISTS (
  SELECT 1 FROM tasks
  WHERE id = NEW.root_task_id AND workspace = NEW.workspace
)
BEGIN
  SELECT RAISE(ABORT, 'workflow workspace must match root task workspace');
END;

-- A workflow may only contain tasks from its own workspace; its root is registered explicitly.
CREATE TRIGGER IF NOT EXISTS trg_workflow_run_tasks_validate_membership
BEFORE INSERT ON workflow_run_tasks
WHEN NOT EXISTS (
  SELECT 1
  FROM workflow_runs w JOIN tasks t ON t.id = NEW.task_id
  WHERE w.id = NEW.workflow_id
    AND w.workspace = t.workspace
    AND (
      (NEW.task_role = 'ROOT' AND w.root_task_id = NEW.task_id AND NEW.step_order = 0)
      OR
      (NEW.task_role = 'SUBTASK' AND w.root_task_id <> NEW.task_id AND NEW.step_order > 0)
    )
)
BEGIN
  SELECT RAISE(ABORT, 'workflow task membership or role is invalid');
END;

-- Dependencies are restricted to tasks in the same workflow. The recursive check prevents cycles.
CREATE TRIGGER IF NOT EXISTS trg_task_dependencies_validate_graph
BEFORE INSERT ON task_dependencies
BEGIN
  SELECT CASE WHEN NOT EXISTS (
    SELECT 1
    FROM workflow_run_tasks a
    JOIN workflow_run_tasks b ON b.workflow_id = a.workflow_id
    WHERE a.workflow_id = NEW.workflow_id
      AND a.task_id = NEW.task_id
      AND b.task_id = NEW.depends_on_task_id
  ) THEN RAISE(ABORT, 'dependency tasks must belong to the same workflow') END;

  SELECT CASE WHEN EXISTS (
    WITH RECURSIVE reachable(task_id) AS (
      SELECT depends_on_task_id
      FROM task_dependencies
      WHERE workflow_id = NEW.workflow_id AND task_id = NEW.depends_on_task_id
      UNION
      SELECT d.depends_on_task_id
      FROM task_dependencies d
      JOIN reachable r ON d.task_id = r.task_id
      WHERE d.workflow_id = NEW.workflow_id
    )
    SELECT 1 FROM reachable WHERE task_id = NEW.task_id
  ) THEN RAISE(ABORT, 'workflow dependency cycle detected') END;
END;

CREATE TRIGGER IF NOT EXISTS trg_task_dependencies_immutable
BEFORE UPDATE ON task_dependencies
BEGIN
  SELECT RAISE(ABORT, 'dependency edges are immutable; create a new plan version');
END;

CREATE TRIGGER IF NOT EXISTS trg_task_dependencies_no_delete
BEFORE DELETE ON task_dependencies
BEGIN
  SELECT RAISE(ABORT, 'dependency edges cannot be deleted; supersede the workflow plan');
END;

CREATE TRIGGER IF NOT EXISTS trg_workflow_runs_valid_transition
BEFORE UPDATE OF status ON workflow_runs
WHEN NOT (
  (OLD.status = 'PLANNED' AND NEW.status IN ('READY', 'CANCELLED'))
  OR (OLD.status = 'READY' AND NEW.status IN ('RUNNING', 'WAITING_OWNER', 'FAILED', 'CANCELLED'))
  OR (OLD.status = 'RUNNING' AND NEW.status IN ('WAITING_OWNER', 'COMPLETED', 'FAILED', 'CANCELLED'))
  OR (OLD.status = 'WAITING_OWNER' AND NEW.status IN ('READY', 'COMPLETED', 'FAILED', 'CANCELLED'))
  OR (OLD.status = 'FAILED' AND NEW.status IN ('READY', 'CANCELLED'))
)
BEGIN
  SELECT RAISE(ABORT, 'invalid workflow status transition');
END;

CREATE TRIGGER IF NOT EXISTS trg_workflow_events_no_update
BEFORE UPDATE ON workflow_events
BEGIN
  SELECT RAISE(ABORT, 'workflow events are append-only');
END;

CREATE TRIGGER IF NOT EXISTS trg_workflow_events_no_delete
BEFORE DELETE ON workflow_events
BEGIN
  SELECT RAISE(ABORT, 'workflow events are append-only');
END;

CREATE TRIGGER IF NOT EXISTS trg_task_assignment_events_no_update
BEFORE UPDATE ON task_assignment_events
BEGIN
  SELECT RAISE(ABORT, 'task assignment events are append-only');
END;

CREATE TRIGGER IF NOT EXISTS trg_task_assignment_events_no_delete
BEFORE DELETE ON task_assignment_events
BEGIN
  SELECT RAISE(ABORT, 'task assignment events are append-only');
END;

-- Workflow and audit history are retained. No runtime behavior is enabled by this migration.


-- Membership and workflow identity are fixed for a plan version.
-- Create a new workflow run/version rather than silently rewriting its task graph.
CREATE TRIGGER IF NOT EXISTS trg_workflow_run_tasks_no_update
BEFORE UPDATE ON workflow_run_tasks
BEGIN
  SELECT RAISE(ABORT, 'workflow task membership is immutable');
END;

CREATE TRIGGER IF NOT EXISTS trg_workflow_run_tasks_no_delete
BEFORE DELETE ON workflow_run_tasks
BEGIN
  SELECT RAISE(ABORT, 'workflow task membership is immutable');
END;

CREATE TRIGGER IF NOT EXISTS trg_workflow_runs_identity_immutable
BEFORE UPDATE OF root_task_id, workspace, created_by, plan_version, created_at ON workflow_runs
BEGIN
  SELECT RAISE(ABORT, 'workflow identity is immutable; create a new plan version');
END;
