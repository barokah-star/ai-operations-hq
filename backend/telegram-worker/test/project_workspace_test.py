from pathlib import Path
import sqlite3

ROOT = Path(__file__).resolve().parents[1]
MIGRATION = ROOT / "migrations" / "0019_project_workspace_foundation.sql"

db = sqlite3.connect(":memory:")
db.execute("PRAGMA foreign_keys = ON")
db.executescript("""
CREATE TABLE agents (
 id TEXT PRIMARY KEY, name TEXT NOT NULL, status TEXT NOT NULL DEFAULT 'ACTIVE',
 workspaces TEXT NOT NULL DEFAULT '["HQ"]'
);
CREATE TABLE tasks (id TEXT PRIMARY KEY, workspace TEXT NOT NULL);
CREATE TABLE skills (id TEXT PRIMARY KEY);
CREATE TABLE memory_records (id TEXT PRIMARY KEY, workspace TEXT NOT NULL);
CREATE TABLE task_artifacts (id TEXT PRIMARY KEY, task_id TEXT NOT NULL REFERENCES tasks(id));
INSERT INTO agents(id,name,workspaces) VALUES
 ('hq-agent','HQ Agent','["HQ"]'),
 ('prb-agent','PRB Agent','["PRB"]'),
 ('nara-agent','Nara Agent','["NARA"]'),
 ('shared-agent','Shared Agent','["HQ","PRB","NARA"]');
INSERT INTO tasks(id,workspace) VALUES
 ('task-hq','HQ'),('task-prb','PRB'),('task-nara','NARA');
INSERT INTO skills(id) VALUES ('skill-one');
INSERT INTO memory_records(id,workspace) VALUES
 ('memory-prb','PRB'),('memory-nara','NARA');
INSERT INTO task_artifacts(id,task_id) VALUES ('artifact-prb','task-prb');
""")
db.executescript(MIGRATION.read_text(encoding="utf-8"))

assert db.execute("SELECT COUNT(*) FROM workspace_registry").fetchone()[0] == 3
assert db.execute("SELECT COUNT(*) FROM projects").fetchone()[0] == 0
assert db.execute("SELECT workspace_type FROM workspace_registry WHERE id='HQ'").fetchone()[0] == "SHARED_INFRA"

db.execute("INSERT INTO projects(id,workspace,slug,name) VALUES ('p-prb','PRB','barbershop-ops','Barbershop Operations')")
db.execute("INSERT INTO projects(id,workspace,slug,name) VALUES ('p-nara','NARA','dunia-longgar','Dunia Longgar')")
db.execute("INSERT INTO project_members(id,project_id,agent_id,member_role) VALUES ('m1','p-prb','prb-agent','LEAD')")
db.execute("INSERT INTO project_members(id,project_id,agent_id,member_role) VALUES ('m2','p-nara','shared-agent','CONTRIBUTOR')")
db.execute("INSERT INTO project_tasks(project_id,task_id,link_role) VALUES ('p-prb','task-prb','PRIMARY')")
db.execute("""INSERT INTO project_resources
 (id,project_id,resource_kind,title,locator_type,external_url,source_task_id,source_memory_id,source_artifact_id)
 VALUES ('r1','p-prb','DOCUMENT','SOP Cabang','EXTERNAL_URL','https://example.com/sop','task-prb','memory-prb','artifact-prb')""")
db.execute("""INSERT INTO project_resources
 (id,project_id,resource_kind,title,source_skill_id,source_agent_id)
 VALUES ('r2','p-nara','VIDEO','Storyboard Episode 1','skill-one','shared-agent')""")
db.execute("""INSERT INTO project_events
 (id,project_id,workspace_context,actor_type,event_type,subject_type,subject_id)
 VALUES ('e1','p-prb','PRB','OWNER','RESOURCE_REGISTERED','RESOURCE','r1')""")

def must_fail(sql, params=(), message="expected integrity failure"):
    try:
        db.execute(sql, params)
    except sqlite3.IntegrityError:
        return
    raise AssertionError(message)

must_fail(
 "INSERT INTO project_members(id,project_id,agent_id,member_role) VALUES ('bad-member','p-prb','nara-agent','LEAD')",
 message="cross-workspace agent membership accepted"
)
must_fail(
 "INSERT INTO project_tasks(project_id,task_id) VALUES ('p-prb','task-nara')",
 message="cross-workspace task link accepted"
)
must_fail(
 """INSERT INTO project_resources(id,project_id,resource_kind,title,source_memory_id)
 VALUES ('bad-memory','p-prb','DOCUMENT','Leak','memory-nara')""",
 message="cross-workspace memory reference accepted"
)
must_fail(
 """INSERT INTO project_resources(id,project_id,resource_kind,title,locator_type,external_url)
 VALUES ('bad-url','p-prb','LINK','Bad URL','EXTERNAL_URL','')""",
 message="empty external URL accepted"
)
must_fail(
 "UPDATE projects SET workspace='NARA' WHERE id='p-prb'",
 message="project workspace reassignment accepted"
)
must_fail(
 "DELETE FROM project_resources WHERE id='r1'",
 message="resource deletion accepted"
)
must_fail(
 "UPDATE project_events SET event_type='PROJECT_UPDATED' WHERE id='e1'",
 message="project event update accepted"
)
must_fail(
 "DELETE FROM project_events WHERE id='e1'",
 message="project event deletion accepted"
)

db.execute("UPDATE project_resources SET status='ARCHIVED' WHERE id='r1'")
db.execute("UPDATE project_members SET status='REVOKED' WHERE id='m1'")
assert db.execute("SELECT status FROM project_resources WHERE id='r1'").fetchone()[0] == "ARCHIVED"
assert db.execute("SELECT status FROM project_members WHERE id='m1'").fetchone()[0] == "REVOKED"
print("Project Workspace SQLite integration checks passed.")
