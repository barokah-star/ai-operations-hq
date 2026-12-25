-- Finance & Cost Controller extension.
-- Extends the existing 0004 provider_usage/cost_policy foundation.
-- Records are accounting metadata only: no payments, subscriptions, provider calls, or billing automation.

CREATE TABLE IF NOT EXISTS finance_budgets (
  id TEXT PRIMARY KEY,
  workspace TEXT NOT NULL REFERENCES workspace_registry(id) ON DELETE RESTRICT,
  period_month TEXT NOT NULL CHECK (
    length(period_month)=7 AND substr(period_month,5,1)='-' AND
    substr(period_month,1,4) NOT GLOB '*[^0-9]*' AND
    substr(period_month,6,2) NOT GLOB '*[^0-9]*' AND
    CAST(substr(period_month,6,2) AS INTEGER) BETWEEN 1 AND 12
  ),
  budget_scope TEXT NOT NULL DEFAULT 'WORKSPACE'
    CHECK (budget_scope IN ('WORKSPACE','PROVIDER','CATEGORY')),
  scope_key TEXT NOT NULL DEFAULT '*',
  amount_minor INTEGER NOT NULL CHECK (amount_minor>=0),
  currency TEXT NOT NULL DEFAULT 'IDR' CHECK (length(currency)=3 AND currency=upper(currency)),
  status TEXT NOT NULL DEFAULT 'PROPOSED'
    CHECK (status IN ('PROPOSED','ACTIVE','PAUSED','REJECTED')),
  approved_by TEXT CHECK (approved_by IS NULL OR approved_by='OWNER'),
  approved_at TEXT,
  created_by TEXT NOT NULL DEFAULT 'OWNER' CHECK (created_by='OWNER'),
  created_at TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ','now')),
  updated_at TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ','now')),
  CHECK ((status='ACTIVE' AND approved_by='OWNER' AND approved_at IS NOT NULL) OR status<>'ACTIVE'),
  UNIQUE(workspace,period_month,budget_scope,scope_key,currency)
);

CREATE TABLE IF NOT EXISTS finance_expenses (
  id TEXT PRIMARY KEY,
  workspace TEXT NOT NULL REFERENCES workspace_registry(id) ON DELETE RESTRICT,
  project_id TEXT REFERENCES projects(id) ON DELETE RESTRICT,
  expense_source TEXT NOT NULL DEFAULT 'MANUAL'
    CHECK (expense_source IN ('MANUAL','PROVIDER_INVOICE','ADJUSTMENT')),
  category TEXT NOT NULL CHECK (length(trim(category)) BETWEEN 1 AND 80),
  description TEXT NOT NULL CHECK (length(trim(description)) BETWEEN 1 AND 500),
  amount_minor INTEGER NOT NULL CHECK (amount_minor>0),
  currency TEXT NOT NULL DEFAULT 'IDR' CHECK (length(currency)=3 AND currency=upper(currency)),
  occurred_on TEXT NOT NULL CHECK (length(occurred_on)=10),
  provider TEXT NOT NULL DEFAULT '',
  external_reference TEXT NOT NULL DEFAULT '' CHECK (length(external_reference)<=160),
  review_status TEXT NOT NULL DEFAULT 'PENDING_REVIEW'
    CHECK (review_status IN ('PENDING_REVIEW','APPROVED','REJECTED','VOID')),
  reviewed_by TEXT CHECK (reviewed_by IS NULL OR reviewed_by='OWNER'),
  reviewed_at TEXT,
  created_by TEXT NOT NULL DEFAULT 'OWNER' CHECK (created_by='OWNER'),
  created_at TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ','now')),
  CHECK ((review_status IN ('APPROVED','REJECTED','VOID') AND reviewed_by='OWNER' AND reviewed_at IS NOT NULL)
      OR (review_status='PENDING_REVIEW' AND reviewed_by IS NULL AND reviewed_at IS NULL))
);

CREATE TABLE IF NOT EXISTS finance_provider_reconciliations (
  id TEXT PRIMARY KEY,
  provider_usage_id TEXT NOT NULL UNIQUE REFERENCES provider_usage(id) ON DELETE RESTRICT,
  workspace TEXT NOT NULL REFERENCES workspace_registry(id) ON DELETE RESTRICT,
  provider TEXT NOT NULL,
  model TEXT NOT NULL,
  period_month TEXT NOT NULL CHECK (length(period_month)=7),
  actual_cost_minor INTEGER NOT NULL CHECK (actual_cost_minor>=0),
  currency TEXT NOT NULL DEFAULT 'USD' CHECK (length(currency)=3 AND currency=upper(currency)),
  invoice_reference TEXT NOT NULL DEFAULT '' CHECK (length(invoice_reference)<=160),
  status TEXT NOT NULL DEFAULT 'PENDING_REVIEW'
    CHECK (status IN ('PENDING_REVIEW','RECONCILED','REJECTED')),
  approved_by TEXT CHECK (approved_by IS NULL OR approved_by='OWNER'),
  approved_at TEXT,
  created_by TEXT NOT NULL DEFAULT 'OWNER' CHECK (created_by='OWNER'),
  created_at TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ','now')),
  CHECK ((status='RECONCILED' AND approved_by='OWNER' AND approved_at IS NOT NULL)
      OR (status<>'RECONCILED'))
);

CREATE TABLE IF NOT EXISTS finance_shared_allocations (
  id TEXT PRIMARY KEY,
  source_expense_id TEXT NOT NULL REFERENCES finance_expenses(id) ON DELETE RESTRICT,
  target_workspace TEXT NOT NULL REFERENCES workspace_registry(id) ON DELETE RESTRICT
    CHECK (target_workspace IN ('PRB','NARA')),
  amount_minor INTEGER NOT NULL CHECK (amount_minor>0),
  currency TEXT NOT NULL CHECK (length(currency)=3 AND currency=upper(currency)),
  allocation_method TEXT NOT NULL DEFAULT 'MANUAL' CHECK (allocation_method='MANUAL'),
  allocation_note TEXT NOT NULL CHECK (length(trim(allocation_note)) BETWEEN 1 AND 500),
  status TEXT NOT NULL DEFAULT 'PENDING_REVIEW'
    CHECK (status IN ('PENDING_REVIEW','APPROVED','REJECTED')),
  approved_by TEXT CHECK (approved_by IS NULL OR approved_by='OWNER'),
  approved_at TEXT,
  created_by TEXT NOT NULL DEFAULT 'OWNER' CHECK (created_by='OWNER'),
  created_at TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ','now')),
  CHECK ((status='APPROVED' AND approved_by='OWNER' AND approved_at IS NOT NULL)
      OR status<>'APPROVED')
);

CREATE TABLE IF NOT EXISTS finance_events (
  id TEXT PRIMARY KEY,
  workspace TEXT NOT NULL REFERENCES workspace_registry(id) ON DELETE RESTRICT,
  subject_type TEXT NOT NULL CHECK (subject_type IN ('BUDGET','EXPENSE','RECONCILIATION','ALLOCATION')),
  subject_id TEXT NOT NULL,
  event_type TEXT NOT NULL CHECK (event_type IN (
    'BUDGET_PROPOSED','BUDGET_ACTIVATED','BUDGET_PAUSED','BUDGET_REJECTED',
    'EXPENSE_RECORDED','EXPENSE_APPROVED','EXPENSE_REJECTED','EXPENSE_VOIDED',
    'PROVIDER_COST_RECORDED','PROVIDER_COST_RECONCILED','PROVIDER_COST_REJECTED',
    'SHARED_COST_ALLOCATION_PROPOSED','SHARED_COST_ALLOCATION_APPROVED','SHARED_COST_ALLOCATION_REJECTED'
  )),
  actor_type TEXT NOT NULL DEFAULT 'OWNER' CHECK (actor_type='OWNER'),
  details_json TEXT NOT NULL DEFAULT '{}' CHECK (json_valid(details_json) AND json_type(details_json)='object' AND length(details_json)<=3000),
  created_at TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ','now'))
);

CREATE INDEX IF NOT EXISTS idx_finance_budgets_period ON finance_budgets(workspace,period_month,status);
CREATE INDEX IF NOT EXISTS idx_finance_expenses_workspace_date ON finance_expenses(workspace,occurred_on DESC);
CREATE INDEX IF NOT EXISTS idx_finance_expenses_review ON finance_expenses(review_status,created_at DESC);
CREATE INDEX IF NOT EXISTS idx_finance_reconciliations_period ON finance_provider_reconciliations(workspace,period_month,status);
CREATE INDEX IF NOT EXISTS idx_finance_allocations_source ON finance_shared_allocations(source_expense_id,status);
CREATE INDEX IF NOT EXISTS idx_finance_events_workspace_created ON finance_events(workspace,created_at DESC);

CREATE TRIGGER IF NOT EXISTS trg_finance_budget_identity_immutable
BEFORE UPDATE OF workspace,period_month,budget_scope,scope_key,amount_minor,currency,created_by,created_at ON finance_budgets BEGIN
  SELECT RAISE(ABORT,'budget terms are immutable; create a new proposal');
END;
CREATE TRIGGER IF NOT EXISTS trg_finance_budget_no_delete
BEFORE DELETE ON finance_budgets BEGIN
  SELECT RAISE(ABORT,'finance budgets cannot be deleted');
END;

CREATE TRIGGER IF NOT EXISTS trg_finance_expense_project_scope_insert
BEFORE INSERT ON finance_expenses
WHEN NEW.project_id IS NOT NULL AND NOT EXISTS (
  SELECT 1 FROM projects p WHERE p.id=NEW.project_id AND p.workspace=NEW.workspace
) BEGIN
  SELECT RAISE(ABORT,'expense project must belong to the same workspace');
END;
CREATE TRIGGER IF NOT EXISTS trg_finance_expense_project_scope_update
BEFORE UPDATE OF project_id,workspace ON finance_expenses
WHEN NEW.project_id IS NOT NULL AND NOT EXISTS (
  SELECT 1 FROM projects p WHERE p.id=NEW.project_id AND p.workspace=NEW.workspace
) BEGIN
  SELECT RAISE(ABORT,'expense project must belong to the same workspace');
END;
CREATE TRIGGER IF NOT EXISTS trg_finance_expense_identity_immutable
BEFORE UPDATE OF workspace,project_id,expense_source,category,description,amount_minor,currency,occurred_on,provider,external_reference,created_by,created_at ON finance_expenses BEGIN
  SELECT RAISE(ABORT,'expense facts are immutable; record an adjustment instead');
END;
CREATE TRIGGER IF NOT EXISTS trg_finance_expense_no_delete
BEFORE DELETE ON finance_expenses BEGIN
  SELECT RAISE(ABORT,'void finance expenses instead of deleting them');
END;

CREATE TRIGGER IF NOT EXISTS trg_finance_reconciliation_usage_scope
BEFORE INSERT ON finance_provider_reconciliations
WHEN NOT EXISTS (
  SELECT 1 FROM provider_usage u
  WHERE u.id=NEW.provider_usage_id AND u.workspace=NEW.workspace
    AND u.provider=NEW.provider AND u.model=NEW.model
) BEGIN
  SELECT RAISE(ABORT,'provider reconciliation must match the source usage record');
END;
CREATE TRIGGER IF NOT EXISTS trg_finance_reconciliation_no_delete
BEFORE DELETE ON finance_provider_reconciliations BEGIN
  SELECT RAISE(ABORT,'provider reconciliations cannot be deleted');
END;

CREATE TRIGGER IF NOT EXISTS trg_finance_allocation_source_guard
BEFORE INSERT ON finance_shared_allocations
WHEN NOT EXISTS (
  SELECT 1 FROM finance_expenses e
  WHERE e.id=NEW.source_expense_id AND e.workspace='HQ'
    AND e.currency=NEW.currency AND e.review_status='APPROVED'
) BEGIN
  SELECT RAISE(ABORT,'shared allocation requires an approved HQ expense in the same currency');
END;
CREATE TRIGGER IF NOT EXISTS trg_finance_allocation_total_guard
BEFORE INSERT ON finance_shared_allocations
WHEN (
  COALESCE((SELECT SUM(amount_minor) FROM finance_shared_allocations
    WHERE source_expense_id=NEW.source_expense_id AND status IN ('PENDING_REVIEW','APPROVED')),0)
  + NEW.amount_minor
) > (SELECT amount_minor FROM finance_expenses WHERE id=NEW.source_expense_id)
BEGIN
  SELECT RAISE(ABORT,'shared allocations cannot exceed the source expense');
END;
CREATE TRIGGER IF NOT EXISTS trg_finance_allocation_identity_immutable
BEFORE UPDATE OF source_expense_id,target_workspace,amount_minor,currency,allocation_method,allocation_note,created_by,created_at ON finance_shared_allocations BEGIN
  SELECT RAISE(ABORT,'allocation terms are immutable; create a new proposal');
END;
CREATE TRIGGER IF NOT EXISTS trg_finance_allocation_no_delete
BEFORE DELETE ON finance_shared_allocations BEGIN
  SELECT RAISE(ABORT,'finance allocations cannot be deleted');
END;

CREATE TRIGGER IF NOT EXISTS trg_finance_events_no_update
BEFORE UPDATE ON finance_events BEGIN
  SELECT RAISE(ABORT,'finance events are append-only');
END;
CREATE TRIGGER IF NOT EXISTS trg_finance_events_no_delete
BEFORE DELETE ON finance_events BEGIN
  SELECT RAISE(ABORT,'finance events are append-only');
END;

-- No budgets, expenses, reconciliations, or allocations are seeded.
