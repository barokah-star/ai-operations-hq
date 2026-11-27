import sqlite3
from pathlib import Path

ROOT = Path(__file__).resolve().parents[1]
MIGRATIONS = ROOT / "migrations"

def main():
    db = sqlite3.connect(":memory:")
    db.execute("PRAGMA foreign_keys = ON")
    files = sorted(MIGRATIONS.glob("*.sql"))
    if not files:
        raise AssertionError("No SQL migrations found")
    for path in files:
        try:
            db.executescript(path.read_text(encoding="utf-8"))
        except sqlite3.Error as exc:
            raise AssertionError(f"Migration failed: {path.name}: {exc}") from exc

    expected = {
        "agent_memory",
        "agent_memory_events",
        "agent_tool_runs",
        "task_dependencies",
        "task_revision_requests",
        "task_retry_attempts",
        "prb_settings",
        "prb_income",
        "prb_cash",
        "task_artifacts",
        "task_verifications",
        "task_repair_attempts",
    }
    actual = {
        row[0]
        for row in db.execute("SELECT name FROM sqlite_master WHERE type='table'")
    }
    missing = expected - actual
    if missing:
        raise AssertionError(f"Expected migration tables missing: {sorted(missing)}")

    # Validate important CHECK/UNIQUE constraints using the migrated schema.
    task_cols = {row[1] for row in db.execute("PRAGMA table_info(tasks)")}
    agent_cols = {row[1] for row in db.execute("PRAGMA table_info(agents)")}
    if not {"id", "owner_chat_id", "workspace"}.issubset(task_cols):
        raise AssertionError("tasks schema lacks fields required by owner-scoped task features")
    if "id" not in agent_cols:
        raise AssertionError("agents schema missing id")

    ddl = {
        name: db.execute("SELECT sql FROM sqlite_master WHERE type='table' AND name=?", (name,)).fetchone()[0].upper()
        for name in expected
    }
    required_fragments = {
        "agent_memory": ["WORKSPACE IN ('HQ', 'PRB', 'NARA')", "STATUS IN ('ACTIVE', 'ARCHIVED')"],
        "task_dependencies": ["UNIQUE(PARENT_TASK_ID, CHILD_TASK_ID)", "CHECK(PARENT_TASK_ID <> CHILD_TASK_ID)"],
        "task_revision_requests": ["UNIQUE(TASK_ID, REVISION_NUMBER)", "'OPEN','IN_PROGRESS','RESOLVED','CANCELLED'"],
        "task_retry_attempts": ["UNIQUE(TASK_ID, ATTEMPT_NUMBER)", "'REQUESTED','SUCCEEDED','FAILED','BLOCKED','CANCELLED'"],
        "task_artifacts": ["'DRAFT', 'APPROVED', 'SUPERSEDED'"],
        "task_verifications": ["'PASS', 'FAIL', 'BLOCKED', 'NEEDS_OWNER_REVIEW'"],
        "task_repair_attempts": ["ATTEMPT_NUMBER BETWEEN 1 AND 3"],
    }
    for table, fragments in required_fragments.items():
        for fragment in fragments:
            if fragment not in ddl[table]:
                raise AssertionError(f"Missing constraint in {table}: {fragment}")

    # Ensure all declared foreign keys resolve to existing parent tables/columns.
    violations = list(db.execute("PRAGMA foreign_key_check"))
    if violations:
        raise AssertionError(f"Foreign-key violations in migrated schema: {violations}")

    print(f"Validated {len(files)} SQL migrations in order; {len(expected)} feature tables and key constraints present.")

if __name__ == "__main__":
    main()
