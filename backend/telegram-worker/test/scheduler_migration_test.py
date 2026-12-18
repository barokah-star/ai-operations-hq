from pathlib import Path
import sqlite3

ROOT = Path(__file__).resolve().parents[1]
MIGRATION = ROOT / "migrations" / "0017_scheduler_foundation.sql"

db = sqlite3.connect(":memory:")
db.execute("PRAGMA foreign_keys = ON")
db.executescript("""
CREATE TABLE tasks (
 id TEXT PRIMARY KEY, workspace TEXT NOT NULL, title TEXT NOT NULL,
 instruction TEXT NOT NULL DEFAULT '', status TEXT NOT NULL DEFAULT 'CREATED',
 owner_chat_id TEXT NOT NULL, source TEXT NOT NULL DEFAULT 'TELEGRAM'
);
""")
db.executescript(MIGRATION.read_text(encoding="utf-8"))
db.execute("INSERT INTO schedules(id,owner_chat_id,workspace,instruction,interval_minutes,next_run_at) VALUES ('s1','owner','PRB','Prepare weekly content plan',60,'2026-12-18T00:00:00.000Z')")
assert db.execute("SELECT status FROM schedules WHERE id='s1'").fetchone()[0] == "PAUSED"
for interval in (4, 10085, 7):
    try:
        db.execute("INSERT INTO schedules(id,owner_chat_id,workspace,instruction,interval_minutes,next_run_at) VALUES (?,?,?,?,?,?)", (f'bad-{interval}','owner','HQ','x',interval,'2026-12-18T00:00:00.000Z'))
        raise AssertionError("invalid interval accepted")
    except sqlite3.IntegrityError:
        pass
db.execute("INSERT INTO tasks(id,workspace,title,instruction,owner_chat_id,source) VALUES ('t1','PRB','Prepare weekly content plan','Prepare weekly content plan','owner','SCHEDULER')")
db.execute("INSERT INTO schedule_occurrences(id,schedule_id,task_id,scheduled_for) VALUES ('o1','s1','t1','2026-12-18T00:00:00.000Z')")
try:
    db.execute("INSERT INTO schedule_occurrences(id,schedule_id,task_id,scheduled_for) VALUES ('o2','s1','t1','2026-12-18T00:00:00.000Z')")
    raise AssertionError("duplicate occurrence accepted")
except sqlite3.IntegrityError:
    pass
try:
    db.execute("UPDATE schedule_occurrences SET scheduled_for='2026-12-18T01:00:00.000Z' WHERE id='o1'")
    raise AssertionError("occurrence was mutable")
except sqlite3.IntegrityError:
    pass
db.execute("INSERT INTO schedule_events(id,schedule_id,event_type,actor_type) VALUES ('e1','s1','CREATED','OWNER')")
try:
    db.execute("DELETE FROM schedule_events WHERE id='e1'")
    raise AssertionError("audit event was deletable")
except sqlite3.IntegrityError:
    pass
try:
    db.execute("UPDATE schedules SET instruction='rewritten' WHERE id='s1'")
    raise AssertionError("schedule definition was mutable")
except sqlite3.IntegrityError:
    pass
print("Scheduler migration SQLite integration checks passed.")
