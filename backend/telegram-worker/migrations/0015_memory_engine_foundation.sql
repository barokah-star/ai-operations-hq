-- Memory Engine foundation for AI Operations HQ.
-- Proposal-first, workspace-isolated, owner-approved memory.
-- Metadata and storage only: no retrieval runtime, embeddings, provider calls, or auto-learning.

CREATE TABLE IF NOT EXISTS memory_records (
  id TEXT PRIMARY KEY,
  workspace TEXT NOT NULL
    CHECK (workspace IN ('HQ', 'PRB', 'NARA')),
  access_scope TEXT NOT NULL
    CHECK (access_scope IN ('OWNER_ONLY', 'HQ_SHARED', 'WORKSPACE_ONLY')),
  memory_type TEXT NOT NULL
    CHECK (memory_type IN (
      'FACT', 'PREFERENCE', 'DECISION', 'PROCEDURE',
      'PROJECT_CONTEXT', 'LESSON', 'POLICY', 'SYSTEM_RULE'
    )),
  title TEXT NOT NULL CHECK (length(title) BETWEEN 1 AND 160),
  status TEXT NOT NULL DEFAULT 'PROPOSED'
    CHECK (status IN ('PROPOSED', 'ACTIVE', 'ARCHIVED', 'REJECTED')),
  importance INTEGER NOT NULL DEFAULT 3 CHECK (importance BETWEEN 1 AND 5),
  retention_policy TEXT NOT NULL DEFAULT 'UNTIL_REPLACED'
    CHECK (retention_policy IN ('30_DAYS', '90_DAYS', '365_DAYS', 'UNTIL_REPLACED', 'PERMANENT')),
  tags_json TEXT NOT NULL DEFAULT '[]'
    CHECK (json_valid(tags_json) AND json_type(tags_json) = 'array'),
  created_by TEXT NOT NULL DEFAULT 'OWNER',
  reviewed_by TEXT CHECK (reviewed_by IS NULL OR reviewed_by = 'OWNER'),
  reviewed_at TEXT,
  expires_at TEXT,
  supersedes_memory_id TEXT REFERENCES memory_records(id) ON DELETE RESTRICT,
  created_at TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ', 'now')),
  updated_at TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ', 'now')),
  CHECK (
    (workspace = 'HQ' AND access_scope IN ('OWNER_ONLY', 'HQ_SHARED'))
    OR
    (workspace IN ('PRB', 'NARA') AND access_scope IN ('OWNER_ONLY', 'WORKSPACE_ONLY'))
  ),
  CHECK (
    status NOT IN ('ACTIVE', 'REJECTED')
    OR (reviewed_by IS NOT NULL AND reviewed_at IS NOT NULL)
  )
);

CREATE TABLE IF NOT EXISTS memory_versions (
  id TEXT PRIMARY KEY,
  memory_id TEXT NOT NULL REFERENCES memory_records(id) ON DELETE RESTRICT,
  version_number INTEGER NOT NULL CHECK (version_number >= 1),
  content TEXT NOT NULL CHECK (length(content) BETWEEN 1 AND 12000),
  summary TEXT NOT NULL DEFAULT '' CHECK (length(summary) <= 1200),
  source_type TEXT NOT NULL DEFAULT 'OWNER'
    CHECK (source_type IN ('OWNER', 'TASK', 'AGENT', 'ARTIFACT', 'SYSTEM')),
  source_ref TEXT NOT NULL DEFAULT '',
  source_task_id TEXT REFERENCES tasks(id) ON DELETE SET NULL,
  source_agent_id TEXT REFERENCES agents(id) ON DELETE SET NULL,
  confidence REAL NOT NULL DEFAULT 1.0 CHECK (confidence >= 0 AND confidence <= 1),
  status TEXT NOT NULL DEFAULT 'PROPOSED'
    CHECK (status IN ('PROPOSED', 'ACTIVE', 'SUPERSEDED', 'REJECTED')),
  created_by TEXT NOT NULL DEFAULT 'OWNER',
  created_at TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ', 'now')),
  UNIQUE (memory_id, version_number),
  UNIQUE (memory_id, id)
);

-- One active snapshot per memory record. Older snapshots remain auditable.
CREATE UNIQUE INDEX IF NOT EXISTS idx_memory_versions_one_active
  ON memory_versions(memory_id)
  WHERE status = 'ACTIVE';

CREATE TABLE IF NOT EXISTS memory_events (
  id TEXT PRIMARY KEY,
  memory_id TEXT REFERENCES memory_records(id) ON DELETE RESTRICT,
  workspace_context TEXT NOT NULL
    CHECK (workspace_context IN ('HQ', 'PRB', 'NARA')),
  actor_type TEXT NOT NULL
    CHECK (actor_type IN ('OWNER', 'AGENT', 'SYSTEM')),
  actor_id TEXT NOT NULL DEFAULT '',
  event_type TEXT NOT NULL
    CHECK (event_type IN (
      'PROPOSED', 'APPROVED', 'REJECTED', 'VERSION_ADDED',
      'ARCHIVED', 'RESTORED', 'ACCESSED', 'SEARCHED', 'EXPIRED'
    )),
  purpose TEXT NOT NULL DEFAULT '' CHECK (length(purpose) <= 500),
  details_json TEXT NOT NULL DEFAULT '{}'
    CHECK (json_valid(details_json) AND length(details_json) <= 3000),
  created_at TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ', 'now'))
);

CREATE INDEX IF NOT EXISTS idx_memory_records_scope_status
  ON memory_records(workspace, access_scope, status, memory_type);
CREATE INDEX IF NOT EXISTS idx_memory_records_importance
  ON memory_records(workspace, status, importance DESC, updated_at DESC);
CREATE INDEX IF NOT EXISTS idx_memory_versions_record
  ON memory_versions(memory_id, version_number DESC);
CREATE INDEX IF NOT EXISTS idx_memory_versions_source_task
  ON memory_versions(source_task_id);
CREATE INDEX IF NOT EXISTS idx_memory_events_memory
  ON memory_events(memory_id, created_at DESC);
CREATE INDEX IF NOT EXISTS idx_memory_events_workspace
  ON memory_events(workspace_context, created_at DESC);

-- Memory content is versioned. Create a new version instead of editing a snapshot.
CREATE TRIGGER IF NOT EXISTS trg_memory_versions_content_immutable
BEFORE UPDATE OF memory_id, version_number, content, summary, source_type,
  source_ref, source_task_id, source_agent_id, confidence, created_by, created_at
ON memory_versions
BEGIN
  SELECT RAISE(ABORT, 'memory version content is immutable; create a new version');
END;

-- A version may become active only after the Owner has approved its parent record.
CREATE TRIGGER IF NOT EXISTS trg_memory_versions_require_owner_approval
BEFORE UPDATE OF status ON memory_versions
WHEN NEW.status = 'ACTIVE'
 AND NOT EXISTS (
   SELECT 1 FROM memory_records
   WHERE id = NEW.memory_id
     AND status = 'ACTIVE'
     AND reviewed_by = 'OWNER'
     AND reviewed_at IS NOT NULL
 )
BEGIN
  SELECT RAISE(ABORT, 'memory version requires Owner-approved active record');
END;

CREATE TRIGGER IF NOT EXISTS trg_memory_versions_valid_status_transition
BEFORE UPDATE OF status ON memory_versions
WHEN NOT (
  (OLD.status = 'PROPOSED' AND NEW.status IN ('ACTIVE', 'REJECTED'))
  OR (OLD.status = 'ACTIVE' AND NEW.status = 'SUPERSEDED')
)
BEGIN
  SELECT RAISE(ABORT, 'invalid memory version status transition');
END;

CREATE TRIGGER IF NOT EXISTS trg_memory_versions_no_delete
BEFORE DELETE ON memory_versions
BEGIN
  SELECT RAISE(ABORT, 'memory versions cannot be deleted');
END;

-- Workspace and access scope are immutable to prevent accidental cross-company reclassification.
CREATE TRIGGER IF NOT EXISTS trg_memory_records_scope_immutable
BEFORE UPDATE OF workspace, access_scope ON memory_records
BEGIN
  SELECT RAISE(ABORT, 'memory workspace and access scope are immutable');
END;

CREATE TRIGGER IF NOT EXISTS trg_memory_records_no_delete
BEFORE DELETE ON memory_records
BEGIN
  SELECT RAISE(ABORT, 'archive or reject memory records instead of deleting them');
END;

-- The event ledger is append-only.
CREATE TRIGGER IF NOT EXISTS trg_memory_events_no_update
BEFORE UPDATE ON memory_events
BEGIN
  SELECT RAISE(ABORT, 'memory events are append-only');
END;

CREATE TRIGGER IF NOT EXISTS trg_memory_events_no_delete
BEFORE DELETE ON memory_events
BEGIN
  SELECT RAISE(ABORT, 'memory events are append-only');
END;

-- Intentionally no seed memories: real facts must be proposed with provenance and Owner review.
