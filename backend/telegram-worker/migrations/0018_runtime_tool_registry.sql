-- Runtime & Tool Registry foundation.
-- Catalogs capabilities and grants. This migration does not expose tools to model calls.

CREATE TABLE IF NOT EXISTS runtime_tools (
  id TEXT PRIMARY KEY,
  slug TEXT NOT NULL UNIQUE,
  name TEXT NOT NULL,
  description TEXT NOT NULL,
  category TEXT NOT NULL,
  handler_key TEXT NOT NULL CHECK (handler_key IN (
    'TASK_READ', 'TASK_LIST', 'WORKFLOW_STATUS', 'ARTIFACT_LIST',
    'ARTIFACT_DRAFT_CREATE', 'DISABLED'
  )),
  execution_mode TEXT NOT NULL CHECK (execution_mode IN (
    'READ_ONLY', 'DRAFT_WRITE', 'INTERNAL_MUTATION', 'EXTERNAL_ACTION'
  )),
  required_scope TEXT NOT NULL CHECK (required_scope IN (
    'READ', 'DRAFT', 'EXECUTE_INTERNAL', 'EXTERNAL_ACTION'
  )),
  approval_required INTEGER NOT NULL DEFAULT 0 CHECK (approval_required IN (0,1)),
  status TEXT NOT NULL DEFAULT 'ACTIVE' CHECK (status IN ('ACTIVE','PAUSED','DEPRECATED')),
  input_schema_json TEXT NOT NULL DEFAULT '{}' CHECK (json_valid(input_schema_json) AND json_type(input_schema_json)='object'),
  output_schema_json TEXT NOT NULL DEFAULT '{}' CHECK (json_valid(output_schema_json) AND json_type(output_schema_json)='object'),
  created_at TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ','now')),
  updated_at TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ','now'))
);

CREATE TABLE IF NOT EXISTS agent_tool_assignments (
  id TEXT PRIMARY KEY,
  agent_id TEXT NOT NULL REFERENCES agents(id) ON DELETE RESTRICT,
  tool_id TEXT NOT NULL REFERENCES runtime_tools(id) ON DELETE RESTRICT,
  status TEXT NOT NULL DEFAULT 'ACTIVE' CHECK (status IN ('ACTIVE','PAUSED','REVOKED')),
  assigned_by TEXT NOT NULL DEFAULT 'OWNER' CHECK (assigned_by='OWNER'),
  created_at TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ','now')),
  updated_at TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ','now')),
  UNIQUE(agent_id, tool_id)
);

CREATE TABLE IF NOT EXISTS tool_execution_records (
  id TEXT PRIMARY KEY,
  task_id TEXT REFERENCES tasks(id) ON DELETE SET NULL,
  agent_id TEXT NOT NULL REFERENCES agents(id) ON DELETE RESTRICT,
  tool_id TEXT NOT NULL REFERENCES runtime_tools(id) ON DELETE RESTRICT,
  assignment_id TEXT REFERENCES agent_tool_assignments(id) ON DELETE SET NULL,
  status TEXT NOT NULL CHECK (status IN ('CREATED','BLOCKED','SUCCEEDED','FAILED')),
  actor_type TEXT NOT NULL CHECK (actor_type IN ('OWNER','AGENT','SYSTEM')),
  input_summary TEXT NOT NULL DEFAULT '' CHECK (length(input_summary)<=2000),
  output_summary TEXT NOT NULL DEFAULT '' CHECK (length(output_summary)<=4000),
  error_message TEXT NOT NULL DEFAULT '' CHECK (length(error_message)<=2000),
  approval_ref TEXT,
  started_at TEXT,
  completed_at TEXT,
  created_at TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ','now'))
);

CREATE INDEX IF NOT EXISTS idx_runtime_tools_status_mode
  ON runtime_tools(status, execution_mode);
CREATE INDEX IF NOT EXISTS idx_agent_tool_assignments_agent_status
  ON agent_tool_assignments(agent_id,status);
CREATE INDEX IF NOT EXISTS idx_tool_execution_agent_created
  ON tool_execution_records(agent_id,created_at DESC);
CREATE INDEX IF NOT EXISTS idx_tool_execution_task
  ON tool_execution_records(task_id);

CREATE TRIGGER IF NOT EXISTS trg_runtime_tool_identity_immutable
BEFORE UPDATE OF slug,name,description,category,handler_key,execution_mode,required_scope,
  approval_required,input_schema_json,output_schema_json,created_at ON runtime_tools BEGIN
  SELECT RAISE(ABORT,'tool definition is immutable; publish a new tool version');
END;
CREATE TRIGGER IF NOT EXISTS trg_runtime_tool_no_delete
BEFORE DELETE ON runtime_tools BEGIN
  SELECT RAISE(ABORT,'runtime tool definitions cannot be deleted');
END;
CREATE TRIGGER IF NOT EXISTS trg_tool_execution_no_update
BEFORE UPDATE ON tool_execution_records BEGIN
  SELECT RAISE(ABORT,'tool execution records are immutable');
END;
CREATE TRIGGER IF NOT EXISTS trg_tool_execution_no_delete
BEFORE DELETE ON tool_execution_records BEGIN
  SELECT RAISE(ABORT,'tool execution records cannot be deleted');
END;

INSERT OR IGNORE INTO runtime_tools
(id,slug,name,description,category,handler_key,execution_mode,required_scope,approval_required,status,input_schema_json,output_schema_json)
VALUES
('tool-task-read','task_read','Read Task','Read one task summary within the assigned Owner scope.','TASKS','TASK_READ','READ_ONLY','READ',0,'ACTIVE',
 '{"type":"object","required":["task_id"],"properties":{"task_id":{"type":"string","maxLength":64}}}',
 '{"type":"object","required":["task"],"properties":{"task":{"type":"object"}}}'),
('tool-task-list','task_list','List Tasks','List recent tasks visible to the current Owner.','TASKS','TASK_LIST','READ_ONLY','READ',0,'ACTIVE',
 '{"type":"object","properties":{"workspace":{"type":"string","enum":["HQ","PRB","NARA"]},"limit":{"type":"integer","minimum":1,"maximum":20}}}',
 '{"type":"object","required":["tasks"],"properties":{"tasks":{"type":"array"}}}'),
('tool-workflow-status','workflow_status','Workflow Status','Read workflow progress and dependency state.','WORKFLOWS','WORKFLOW_STATUS','READ_ONLY','READ',0,'ACTIVE',
 '{"type":"object","required":["task_id"],"properties":{"task_id":{"type":"string","maxLength":64}}}',
 '{"type":"object","required":["workflow"],"properties":{"workflow":{"type":"object"}}}'),
('tool-artifact-list','artifact_list','List Draft Artifacts','List draft artifacts attached to an Owner-visible task.','ARTIFACTS','ARTIFACT_LIST','READ_ONLY','READ',0,'ACTIVE',
 '{"type":"object","required":["task_id"],"properties":{"task_id":{"type":"string","maxLength":64}}}',
 '{"type":"object","required":["artifacts"],"properties":{"artifacts":{"type":"array"}}}'),
('tool-artifact-draft-create','artifact_draft_create','Create Draft Artifact','Create a draft artifact. Never publishes or sends it externally.','ARTIFACTS','ARTIFACT_DRAFT_CREATE','DRAFT_WRITE','DRAFT',1,'PAUSED',
 '{"type":"object","required":["task_id","title","content"],"properties":{"task_id":{"type":"string"},"title":{"type":"string","maxLength":160},"content":{"type":"string","maxLength":7000}}}',
 '{"type":"object","required":["artifact_id","status"],"properties":{"artifact_id":{"type":"string"},"status":{"type":"string","const":"DRAFT"}}}'),
('tool-external-publish','external_publish','External Publish','Reserved capability for external publication. Not implemented or assignable.','EXTERNAL','DISABLED','EXTERNAL_ACTION','EXTERNAL_ACTION',1,'PAUSED',
 '{"type":"object"}','{"type":"object"}');

INSERT OR IGNORE INTO agent_tool_assignments(id,agent_id,tool_id,assigned_by)
SELECT 'ata-'||a.id||'-'||t.slug, a.id, t.id, 'OWNER'
FROM agents a CROSS JOIN runtime_tools t
WHERE t.slug IN ('task_read','task_list','workflow_status','artifact_list')
AND a.id IN ('hq-orchestrator','platform-engineer','research-analyst','qa-reviewer',
'prb-operations','prb-marketing','prb-product-growth','prb-customer-insight',
'shared-finance','nara-creative','nara-script','nara-production','nara-distribution')
AND a.status='ACTIVE';

-- Draft artifact creation is intentionally PAUSED and has no initial assignments.
