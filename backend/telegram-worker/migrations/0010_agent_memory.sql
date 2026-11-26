-- Owner-scoped, auditable long-term memory for specialist agents.
CREATE TABLE IF NOT EXISTS agent_memory (
  id TEXT PRIMARY KEY,
  owner_chat_id TEXT NOT NULL,
  workspace TEXT NOT NULL CHECK (workspace IN ('HQ', 'PRB', 'NARA')),
  agent_id TEXT NOT NULL REFERENCES agents(id),
  memory_key TEXT NOT NULL,
  memory_value TEXT NOT NULL,
  status TEXT NOT NULL DEFAULT 'ACTIVE' CHECK (status IN ('ACTIVE', 'ARCHIVED')),
  created_by TEXT NOT NULL DEFAULT 'OWNER',
  created_at TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ', 'now')),
  updated_at TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ', 'now'))
);
CREATE INDEX IF NOT EXISTS idx_agent_memory_scope ON agent_memory(owner_chat_id, workspace, agent_id, status, created_at DESC);
CREATE TABLE IF NOT EXISTS agent_memory_events (
  id TEXT PRIMARY KEY,
  memory_id TEXT NOT NULL REFERENCES agent_memory(id),
  owner_chat_id TEXT NOT NULL,
  event_type TEXT NOT NULL,
  details TEXT,
  created_at TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ', 'now'))
);
CREATE INDEX IF NOT EXISTS idx_agent_memory_events_owner ON agent_memory_events(owner_chat_id, memory_id, created_at DESC);
