from pathlib import Path
import sqlite3

ROOT = Path(__file__).resolve().parents[1]
MIGRATION = ROOT / "migrations" / "0016_workflow_orchestration_foundation.sql"

db = sqlite3.connect(":memory:")
db.execute("PRAGMA foreign_keys = ON")
db.executescript("""
CREATE TABLE agents (
  id TEXT PRIMARY KEY
);

CREATE TABLE tasks (
  id TEXT PRIMARY KEY,
  workspace TEXT NOT NULL CHECK (workspace IN ('HQ', 'PRB', 'NARA')),
  title TEXT NOT NULL,
  instruction TEXT NOT NULL DEFAULT '',
  status TEXT NOT NULL CHECK (status IN ('CREATED','READY','IN_PROGRESS','WAITING_INPUT','REVISION','COMPLETED','FAILED','CANCELLED')),
  owner_chat_id TEXT NOT NULL DEFAULT 'owner',
  source TEXT NOT NULL DEFAULT 'TELEGRAM',
  created_at TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ', 'now')),
  updated_at TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ', 'now')),
  parent_task_id TEXT REFERENCES tasks(id),
  plan_order INTEGER,
  task_kind TEXT NOT NULL DEFAULT 'STANDARD',
  acceptance_criteria TEXT,
  assigned_agent_id TEXT
);

CREATE TABLE task_events (
  id TEXT PRIMARY KEY,
  task_id TEXT NOT NULL REFERENCES tasks(id),
  event_type TEXT NOT NULL,
  actor TEXT NOT NULL DEFAULT 'SYSTEM',
  details TEXT,
  created_at TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ', 'now'))
);
""")

db.executemany("INSERT INTO agents(id) VALUES (?)", [("agent-a",), ("agent-b",)])
tasks = [
    ("root-prb", "PRB", "CREATED", None, None, None),
    ("prb-step-1", "PRB", "WAITING_INPUT", "root-prb", 1, "agent-a"),
    ("prb-step-2", "PRB", "READY", "root-prb", 2, "agent-b"),
    ("root-nara", "NARA", "CREATED", None, None, None),
    ("nara-step-1", "NARA", "CREATED", "root-nara", 1, "agent-a"),
    ("nara-step-2", "NARA", "CREATED", "root-nara", 2, "agent-b"),
    ("root-hq", "HQ", "CREATED", None, None, None),
    ("hq-step-1", "HQ", "COMPLETED", "root-hq", 1, "agent-a"),
    ("hq-step-2", "HQ", "COMPLETED", "root-hq", 2, "agent-b"),
]
for task_id, workspace, status, parent, order, agent in tasks:
    db.execute(
        "INSERT INTO tasks(id, workspace, title, status, parent_task_id, plan_order, assigned_agent_id) VALUES (?, ?, ?, ?, ?, ?, ?)",
        (task_id, workspace, task_id, status, parent, order, agent),
    )

db.executescript(MIGRATION.read_text(encoding="utf-8"))

runs = dict(db.execute("SELECT root_task_id, status FROM workflow_runs").fetchall())
assert runs == {
    "root-prb": "WAITING_OWNER",
    "root-nara": "READY",
    "root-hq": "COMPLETED",
}, runs

# Each legacy plan has root + two subtasks and a single sequential dependency.
assert db.execute("SELECT COUNT(*) FROM workflow_run_tasks").fetchone()[0] == 9
assert db.execute("SELECT COUNT(*) FROM task_dependencies").fetchone()[0] == 3
assert db.execute(
    "SELECT depends_on_task_id FROM task_dependencies WHERE task_id='prb-step-2'"
).fetchone()[0] == "prb-step-1"
assert db.execute(
    "SELECT status FROM tasks WHERE id='root-hq'"
).fetchone()[0] == "COMPLETED"
assert db.execute(
    "SELECT COUNT(*) FROM task_assignment_events"
).fetchone()[0] == 6

# Dependency cycles and cross-workspace membership must be rejected.
try:
    db.execute(
        "INSERT INTO task_dependencies(id, workflow_id, task_id, depends_on_task_id) VALUES ('cycle', 'legacy-workflow-root-prb', 'prb-step-1', 'prb-step-2')"
    )
    raise AssertionError("dependency cycle was accepted")
except sqlite3.IntegrityError as exc:
    assert "cycle" in str(exc).lower()

try:
    db.execute(
        "INSERT INTO workflow_run_tasks(workflow_id, task_id, task_role, step_order) VALUES ('legacy-workflow-root-prb', 'nara-step-1', 'SUBTASK', 9)"
    )
    raise AssertionError("cross-workspace task membership was accepted")
except sqlite3.IntegrityError:
    pass

# Audit records and plan membership are immutable.
event_id = db.execute("SELECT id FROM workflow_events LIMIT 1").fetchone()[0]
try:
    db.execute("UPDATE workflow_events SET details_json='{}' WHERE id=?", (event_id,))
    raise AssertionError("workflow audit event was mutable")
except sqlite3.IntegrityError:
    pass

try:
    db.execute("DELETE FROM workflow_run_tasks WHERE workflow_id='legacy-workflow-root-prb' AND task_id='prb-step-1'")
    raise AssertionError("workflow membership was deletable")
except sqlite3.IntegrityError:
    pass

print("Workflow migration SQLite integration checks passed.")
