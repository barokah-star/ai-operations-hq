from pathlib import Path
import sqlite3

ROOT = Path(__file__).resolve().parents[1]
MIGRATION = ROOT / "migrations" / "0020_finance_cost_controller_foundation.sql"

db = sqlite3.connect(":memory:")
db.execute("PRAGMA foreign_keys = ON")
db.executescript("""
CREATE TABLE workspace_registry (
 id TEXT PRIMARY KEY
);
INSERT INTO workspace_registry VALUES ('HQ'),('PRB'),('NARA');
CREATE TABLE projects (id TEXT PRIMARY KEY, workspace TEXT NOT NULL);
INSERT INTO projects VALUES ('p-prb','PRB');
CREATE TABLE tasks (id TEXT PRIMARY KEY);
CREATE TABLE task_runs (id TEXT PRIMARY KEY);
CREATE TABLE provider_usage (
 id TEXT PRIMARY KEY, task_id TEXT NOT NULL, run_id TEXT NOT NULL,
 workspace TEXT NOT NULL, provider TEXT NOT NULL, model TEXT NOT NULL
);
INSERT INTO provider_usage VALUES ('u1','t1','r1','PRB','openai','model-a');
""")
db.executescript(MIGRATION.read_text(encoding="utf-8"))

db.execute("""INSERT INTO finance_budgets
 (id,workspace,period_month,budget_scope,scope_key,amount_minor,currency)
 VALUES ('b1','PRB','2026-12','WORKSPACE','*',500000,'IDR')""")
db.execute("""UPDATE finance_budgets SET status='ACTIVE',approved_by='OWNER',
 approved_at='2026-12-21T00:00:00Z' WHERE id='b1'""")
assert db.execute("SELECT status FROM finance_budgets WHERE id='b1'").fetchone()[0] == 'ACTIVE'

db.execute("""INSERT INTO finance_expenses
 (id,workspace,project_id,category,description,amount_minor,currency,occurred_on)
 VALUES ('e1','HQ',NULL,'INFRASTRUCTURE','Shared server invoice',100000,'IDR','2026-12-20')""")
db.execute("""UPDATE finance_expenses SET review_status='APPROVED',reviewed_by='OWNER',
 reviewed_at='2026-12-21T00:00:00Z' WHERE id='e1'""")
db.execute("""INSERT INTO finance_shared_allocations
 (id,source_expense_id,target_workspace,amount_minor,currency,allocation_note)
 VALUES ('a1','e1','PRB',60000,'IDR','Usage recorded for PRB')""")
db.execute("""INSERT INTO finance_shared_allocations
 (id,source_expense_id,target_workspace,amount_minor,currency,allocation_note)
 VALUES ('a2','e1','NARA',40000,'IDR','Usage recorded for NARA')""")
db.execute("""UPDATE finance_shared_allocations SET status='APPROVED',approved_by='OWNER',
 approved_at='2026-12-21T00:00:00Z' WHERE id='a1'""")
assert db.execute("SELECT SUM(amount_minor) FROM finance_shared_allocations WHERE source_expense_id='e1'").fetchone()[0] == 100000

db.execute("""INSERT INTO finance_provider_reconciliations
 (id,provider_usage_id,workspace,provider,model,period_month,actual_cost_minor,currency)
 VALUES ('r1','u1','PRB','openai','model-a','2026-12',125,'USD')""")
db.execute("""UPDATE finance_provider_reconciliations SET status='RECONCILED',
 approved_by='OWNER',approved_at='2026-12-21T00:00:00Z' WHERE id='r1'""")

def must_fail(sql, params=(), message="expected integrity failure"):
    try:
        db.execute(sql, params)
    except sqlite3.IntegrityError:
        return
    raise AssertionError(message)

must_fail("INSERT INTO finance_expenses(id,workspace,project_id,category,description,amount_minor,occurred_on) VALUES ('bad','HQ','p-prb','X','Wrong project',1,'2026-12-20')", message="cross-workspace project expense accepted")
must_fail("INSERT INTO finance_shared_allocations(id,source_expense_id,target_workspace,amount_minor,currency,allocation_note) VALUES ('a3','e1','PRB',1,'IDR','Over allocation')", message="allocation above source amount accepted")
must_fail("INSERT INTO finance_provider_reconciliations(id,provider_usage_id,workspace,provider,model,period_month,actual_cost_minor) VALUES ('bad-recon','u1','NARA','openai','model-a','2026-12',1)", message="cross-workspace provider reconciliation accepted")
must_fail("UPDATE finance_expenses SET amount_minor=1 WHERE id='e1'", message="expense amount mutation accepted")
must_fail("DELETE FROM finance_expenses WHERE id='e1'", message="expense deletion accepted")
db.execute("""INSERT INTO finance_events(id,workspace,subject_type,subject_id,event_type)
 VALUES ('fe1','HQ','EXPENSE','e1','EXPENSE_APPROVED')""")
must_fail("DELETE FROM finance_events WHERE id='fe1'", message="finance event deletion accepted")
must_fail("UPDATE finance_events SET event_type='EXPENSE_REJECTED' WHERE id='fe1'", message="finance event update accepted")

print("Finance & Cost Controller SQLite integration checks passed.")
