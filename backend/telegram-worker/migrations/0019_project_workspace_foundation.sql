-- Project Workspace foundation.
-- Metadata and references only: no file uploads, object storage, provider calls, or production data movement.

CREATE TABLE IF NOT EXISTS workspace_registry (
  id TEXT PRIMARY KEY CHECK (id IN ('HQ','PRB','NARA')),
  display_name TEXT NOT NULL,
  workspace_type TEXT NOT NULL CHECK (workspace_type IN ('SHARED_INFRA','BUSINESS_UNIT')),
  status TEXT NOT NULL DEFAULT 'ACTIVE' CHECK (status IN ('ACTIVE','PAUSED')),
  created_at TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ','now')),
  updated_at TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ','now'))
);

INSERT OR IGNORE INTO workspace_registry(id,display_name,workspace_type) VALUES
 ('HQ','AI Operations HQ','SHARED_INFRA'),
 ('PRB','PRB AI Company','BUSINESS_UNIT'),
 ('NARA','Nara Quiet Studio','BUSINESS_UNIT');

CREATE TABLE IF NOT EXISTS projects (
  id TEXT PRIMARY KEY,
  workspace TEXT NOT NULL REFERENCES workspace_registry(id) ON DELETE RESTRICT,
  slug TEXT NOT NULL,
  name TEXT NOT NULL CHECK (length(trim(name)) BETWEEN 1 AND 160),
  description TEXT NOT NULL DEFAULT '' CHECK (length(description)<=2000),
  status TEXT NOT NULL DEFAULT 'PLANNING'
    CHECK (status IN ('PLANNING','ACTIVE','ON_HOLD','COMPLETED','ARCHIVED')),
  created_by TEXT NOT NULL DEFAULT 'OWNER' CHECK (created_by='OWNER'),
  created_at TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ','now')),
  updated_at TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ','now')),
  UNIQUE(workspace,slug)
);

CREATE TABLE IF NOT EXISTS project_members (
  id TEXT PRIMARY KEY,
  project_id TEXT NOT NULL REFERENCES projects(id) ON DELETE RESTRICT,
  agent_id TEXT NOT NULL REFERENCES agents(id) ON DELETE RESTRICT,
  member_role TEXT NOT NULL CHECK (member_role IN ('LEAD','CONTRIBUTOR','REVIEWER','OBSERVER')),
  status TEXT NOT NULL DEFAULT 'ACTIVE' CHECK (status IN ('ACTIVE','PAUSED','REVOKED')),
  assigned_by TEXT NOT NULL DEFAULT 'OWNER' CHECK (assigned_by='OWNER'),
  created_at TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ','now')),
  updated_at TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ','now')),
  UNIQUE(project_id,agent_id)
);

CREATE TABLE IF NOT EXISTS project_tasks (
  project_id TEXT NOT NULL REFERENCES projects(id) ON DELETE RESTRICT,
  task_id TEXT NOT NULL REFERENCES tasks(id) ON DELETE RESTRICT,
  link_role TEXT NOT NULL DEFAULT 'RELATED' CHECK (link_role IN ('PRIMARY','RELATED','BLOCKER','FOLLOW_UP')),
  linked_by TEXT NOT NULL DEFAULT 'OWNER' CHECK (linked_by='OWNER'),
  created_at TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ','now')),
  PRIMARY KEY(project_id,task_id)
);

-- Resource records describe files/links. Binary content is not stored by this module.
CREATE TABLE IF NOT EXISTS project_resources (
  id TEXT PRIMARY KEY,
  project_id TEXT NOT NULL REFERENCES projects(id) ON DELETE RESTRICT,
  resource_kind TEXT NOT NULL
    CHECK (resource_kind IN ('DOCUMENT','IMAGE','VIDEO','AUDIO','DATASET','LINK','OTHER')),
  title TEXT NOT NULL CHECK (length(trim(title)) BETWEEN 1 AND 180),
  description TEXT NOT NULL DEFAULT '' CHECK (length(description)<=2000),
  locator_type TEXT NOT NULL DEFAULT 'METADATA_ONLY'
    CHECK (locator_type IN ('METADATA_ONLY','EXTERNAL_URL')),
  external_url TEXT,
  mime_type TEXT NOT NULL DEFAULT '' CHECK (length(mime_type)<=120),
  size_bytes INTEGER CHECK (size_bytes IS NULL OR size_bytes>=0),
  checksum_sha256 TEXT NOT NULL DEFAULT '' CHECK (length(checksum_sha256) IN (0,64)),
  status TEXT NOT NULL DEFAULT 'DRAFT' CHECK (status IN ('DRAFT','READY','ARCHIVED')),
  access_scope TEXT NOT NULL DEFAULT 'WORKSPACE_ONLY'
    CHECK (access_scope IN ('OWNER_ONLY','WORKSPACE_ONLY')),
  source_task_id TEXT REFERENCES tasks(id) ON DELETE RESTRICT,
  source_agent_id TEXT REFERENCES agents(id) ON DELETE RESTRICT,
  source_skill_id TEXT REFERENCES skills(id) ON DELETE RESTRICT,
  source_memory_id TEXT REFERENCES memory_records(id) ON DELETE RESTRICT,
  source_artifact_id TEXT REFERENCES task_artifacts(id) ON DELETE RESTRICT,
  created_by TEXT NOT NULL DEFAULT 'OWNER' CHECK (created_by IN ('OWNER','AGENT','SYSTEM')),
  created_at TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ','now')),
  updated_at TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ','now')),
  CHECK ((locator_type='METADATA_ONLY' AND external_url IS NULL) OR
         (locator_type='EXTERNAL_URL' AND external_url IS NOT NULL AND length(trim(external_url)) BETWEEN 1 AND 2048)),
  CHECK (source_memory_id IS NULL OR source_task_id IS NULL OR source_artifact_id IS NULL)
);

CREATE TABLE IF NOT EXISTS project_events (
  id TEXT PRIMARY KEY,
  project_id TEXT NOT NULL REFERENCES projects(id) ON DELETE RESTRICT,
  workspace_context TEXT NOT NULL CHECK (workspace_context IN ('HQ','PRB','NARA')),
  actor_type TEXT NOT NULL CHECK (actor_type IN ('OWNER','AGENT','SYSTEM')),
  actor_id TEXT NOT NULL DEFAULT '',
  event_type TEXT NOT NULL CHECK (event_type IN (
    'PROJECT_CREATED','PROJECT_UPDATED','STATUS_CHANGED','MEMBER_ASSIGNED','MEMBER_PAUSED',
    'MEMBER_REVOKED','TASK_LINKED','TASK_UNLINKED','RESOURCE_REGISTERED',
    'RESOURCE_UPDATED','RESOURCE_ARCHIVED'
  )),
  subject_type TEXT NOT NULL DEFAULT 'PROJECT' CHECK (subject_type IN ('PROJECT','MEMBER','TASK','RESOURCE')),
  subject_id TEXT NOT NULL DEFAULT '',
  details_json TEXT NOT NULL DEFAULT '{}' CHECK (json_valid(details_json) AND json_type(details_json)='object' AND length(details_json)<=3000),
  created_at TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ','now'))
);

CREATE INDEX IF NOT EXISTS idx_projects_workspace_status ON projects(workspace,status,updated_at DESC);
CREATE INDEX IF NOT EXISTS idx_project_members_agent_status ON project_members(agent_id,status);
CREATE INDEX IF NOT EXISTS idx_project_tasks_task ON project_tasks(task_id,project_id);
CREATE INDEX IF NOT EXISTS idx_project_resources_project_status ON project_resources(project_id,status,created_at DESC);
CREATE INDEX IF NOT EXISTS idx_project_resources_task ON project_resources(source_task_id);
CREATE INDEX IF NOT EXISTS idx_project_events_project_created ON project_events(project_id,created_at DESC);
CREATE INDEX IF NOT EXISTS idx_project_events_workspace_created ON project_events(workspace_context,created_at DESC);

-- Agent membership must respect the existing canonical agents.workspaces allow-list.
CREATE TRIGGER IF NOT EXISTS trg_project_members_workspace_guard_insert
BEFORE INSERT ON project_members
WHEN NOT EXISTS (
  SELECT 1 FROM projects p JOIN agents a ON a.id=NEW.agent_id
  WHERE p.id=NEW.project_id AND a.status='ACTIVE'
    AND json_valid(a.workspaces)
    AND EXISTS (SELECT 1 FROM json_each(a.workspaces) w WHERE w.value=p.workspace)
)
BEGIN
  SELECT RAISE(ABORT,'agent is not active or not assigned to this workspace');
END;

CREATE TRIGGER IF NOT EXISTS trg_project_members_workspace_guard_update
BEFORE UPDATE OF project_id,agent_id ON project_members
WHEN NOT EXISTS (
  SELECT 1 FROM projects p JOIN agents a ON a.id=NEW.agent_id
  WHERE p.id=NEW.project_id AND a.status='ACTIVE'
    AND json_valid(a.workspaces)
    AND EXISTS (SELECT 1 FROM json_each(a.workspaces) w WHERE w.value=p.workspace)
)
BEGIN
  SELECT RAISE(ABORT,'agent is not active or not assigned to this workspace');
END;

CREATE TRIGGER IF NOT EXISTS trg_project_tasks_workspace_guard_insert
BEFORE INSERT ON project_tasks
WHEN NOT EXISTS (
  SELECT 1 FROM projects p JOIN tasks t ON t.id=NEW.task_id
  WHERE p.id=NEW.project_id AND p.workspace=t.workspace
)
BEGIN
  SELECT RAISE(ABORT,'task and project must belong to the same workspace');
END;

CREATE TRIGGER IF NOT EXISTS trg_project_tasks_workspace_guard_update
BEFORE UPDATE OF project_id,task_id ON project_tasks
WHEN NOT EXISTS (
  SELECT 1 FROM projects p JOIN tasks t ON t.id=NEW.task_id
  WHERE p.id=NEW.project_id AND p.workspace=t.workspace
)
BEGIN
  SELECT RAISE(ABORT,'task and project must belong to the same workspace');
END;

CREATE TRIGGER IF NOT EXISTS trg_project_resources_scope_guard_insert
BEFORE INSERT ON project_resources
WHEN
  (NEW.source_task_id IS NOT NULL AND NOT EXISTS (
    SELECT 1 FROM projects p JOIN tasks t ON t.id=NEW.source_task_id
    WHERE p.id=NEW.project_id AND p.workspace=t.workspace
  ))
  OR
  (NEW.source_agent_id IS NOT NULL AND NOT EXISTS (
    SELECT 1 FROM projects p JOIN agents a ON a.id=NEW.source_agent_id
    WHERE p.id=NEW.project_id AND a.status='ACTIVE' AND json_valid(a.workspaces)
      AND EXISTS (SELECT 1 FROM json_each(a.workspaces) w WHERE w.value=p.workspace)
  ))
  OR
  (NEW.source_memory_id IS NOT NULL AND NOT EXISTS (
    SELECT 1 FROM projects p JOIN memory_records m ON m.id=NEW.source_memory_id
    WHERE p.id=NEW.project_id AND p.workspace=m.workspace
  ))
  OR
  (NEW.source_artifact_id IS NOT NULL AND NOT EXISTS (
    SELECT 1 FROM projects p JOIN task_artifacts a ON a.id=NEW.source_artifact_id
      JOIN tasks t ON t.id=a.task_id
    WHERE p.id=NEW.project_id AND p.workspace=t.workspace
  ))
BEGIN
  SELECT RAISE(ABORT,'resource source must remain inside its project workspace');
END;

CREATE TRIGGER IF NOT EXISTS trg_project_resources_scope_guard_update
BEFORE UPDATE OF project_id,source_task_id,source_agent_id,source_memory_id,source_artifact_id ON project_resources
WHEN
  (NEW.source_task_id IS NOT NULL AND NOT EXISTS (
    SELECT 1 FROM projects p JOIN tasks t ON t.id=NEW.source_task_id
    WHERE p.id=NEW.project_id AND p.workspace=t.workspace
  ))
  OR
  (NEW.source_agent_id IS NOT NULL AND NOT EXISTS (
    SELECT 1 FROM projects p JOIN agents a ON a.id=NEW.source_agent_id
    WHERE p.id=NEW.project_id AND a.status='ACTIVE' AND json_valid(a.workspaces)
      AND EXISTS (SELECT 1 FROM json_each(a.workspaces) w WHERE w.value=p.workspace)
  ))
  OR
  (NEW.source_memory_id IS NOT NULL AND NOT EXISTS (
    SELECT 1 FROM projects p JOIN memory_records m ON m.id=NEW.source_memory_id
    WHERE p.id=NEW.project_id AND p.workspace=m.workspace
  ))
  OR
  (NEW.source_artifact_id IS NOT NULL AND NOT EXISTS (
    SELECT 1 FROM projects p JOIN task_artifacts a ON a.id=NEW.source_artifact_id
      JOIN tasks t ON t.id=a.task_id
    WHERE p.id=NEW.project_id AND p.workspace=t.workspace
  ))
BEGIN
  SELECT RAISE(ABORT,'resource source must remain inside its project workspace');
END;

CREATE TRIGGER IF NOT EXISTS trg_projects_workspace_slug_immutable
BEFORE UPDATE OF workspace,slug,created_by,created_at ON projects BEGIN
  SELECT RAISE(ABORT,'project workspace and identity are immutable');
END;
CREATE TRIGGER IF NOT EXISTS trg_project_resources_no_delete
BEFORE DELETE ON project_resources BEGIN
  SELECT RAISE(ABORT,'archive project resources instead of deleting them');
END;
CREATE TRIGGER IF NOT EXISTS trg_project_members_no_delete
BEFORE DELETE ON project_members BEGIN
  SELECT RAISE(ABORT,'revoke project members instead of deleting them');
END;
CREATE TRIGGER IF NOT EXISTS trg_project_events_no_update
BEFORE UPDATE ON project_events BEGIN
  SELECT RAISE(ABORT,'project events are append-only');
END;
CREATE TRIGGER IF NOT EXISTS trg_project_events_no_delete
BEFORE DELETE ON project_events BEGIN
  SELECT RAISE(ABORT,'project events are append-only');
END;

-- No projects, members, or resource records are seeded. Owner creates real workspace data explicitly.
