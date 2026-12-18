from pathlib import Path
import sqlite3

ROOT = Path(__file__).resolve().parents[1]
MIGRATION = ROOT / "migrations" / "0018_runtime_tool_registry.sql"

db = sqlite3.connect(":memory:")
db.execute("PRAGMA foreign_keys = ON")
db.executescript("""
CREATE TABLE agents (
 id TEXT PRIMARY KEY, name TEXT NOT NULL, status TEXT NOT NULL DEFAULT 'ACTIVE',
 permission_scope TEXT NOT NULL DEFAULT 'DRAFT'
);
CREATE TABLE tasks (id TEXT PRIMARY KEY);
INSERT INTO agents(id,name,status,permission_scope) VALUES
 ('hq-orchestrator','HQ Orchestrator','ACTIVE','DRAFT'),
 ('research-analyst','Research Analyst','ACTIVE','READ'),
 ('qa-reviewer','QA Reviewer','ACTIVE','READ'),
 ('platform-engineer','Platform Engineer','ACTIVE','DRAFT');
""")
db.executescript(MIGRATION.read_text(encoding="utf-8"))
assert db.execute("SELECT COUNT(*) FROM runtime_tools").fetchone()[0] == 6
assert db.execute("SELECT COUNT(*) FROM agent_tool_assignments").fetchone()[0] == 16
assert db.execute("SELECT status,approval_required FROM runtime_tools WHERE slug='artifact_draft_create'").fetchone() == ("PAUSED",1)
assert db.execute("SELECT status,handler_key FROM runtime_tools WHERE slug='external_publish'").fetchone() == ("PAUSED","DISABLED")
assert db.execute("SELECT COUNT(*) FROM agent_tool_assignments a JOIN runtime_tools t ON t.id=a.tool_id WHERE t.execution_mode='EXTERNAL_ACTION'").fetchone()[0] == 0
try:
 db.execute("UPDATE runtime_tools SET handler_key='ARBITRARY_URL' WHERE slug='task_read'")
 raise AssertionError("tool definition mutation accepted")
except sqlite3.IntegrityError:
 pass
db.execute("INSERT INTO tool_execution_records(id,agent_id,tool_id,status,actor_type) VALUES('x','research-analyst','tool-task-read','SUCCEEDED','AGENT')")
try:
 db.execute("UPDATE tool_execution_records SET status='FAILED' WHERE id='x'")
 raise AssertionError("execution ledger mutable")
except sqlite3.IntegrityError:
 pass
try:
 db.execute("DELETE FROM tool_execution_records WHERE id='x'")
 raise AssertionError("execution ledger deletable")
except sqlite3.IntegrityError:
 pass
print("Runtime tool registry SQLite integration checks passed.")
