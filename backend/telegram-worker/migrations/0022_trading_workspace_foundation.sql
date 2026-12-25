-- Trading AI workspace foundation.
-- No exchange credentials, account balances, positions, or orders are stored by this migration.
-- The initial state is research-only and cannot enable live execution.

CREATE TABLE IF NOT EXISTS trading_workspace_state (
  id TEXT PRIMARY KEY CHECK (id='TRADING_AI'),
  mode TEXT NOT NULL DEFAULT 'RESEARCH'
    CHECK (mode IN ('RESEARCH','PAPER','LIVE')),
  connector_id TEXT NOT NULL DEFAULT 'INDODAX',
  connector_status TEXT NOT NULL DEFAULT 'NOT_CONFIGURED'
    CHECK (connector_status IN ('NOT_CONFIGURED','DISCONNECTED','READ_ONLY','PAPER_READY','LIVE_READY','ERROR')),
  live_enabled INTEGER NOT NULL DEFAULT 0 CHECK (live_enabled IN (0,1)),
  updated_at TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ','now')),
  CHECK (mode<>'LIVE' OR live_enabled=1),
  CHECK (live_enabled=0 OR connector_status='LIVE_READY')
);

INSERT OR IGNORE INTO trading_workspace_state(id,mode,connector_id,connector_status,live_enabled)
VALUES ('TRADING_AI','RESEARCH','INDODAX','NOT_CONFIGURED',0);

CREATE TRIGGER IF NOT EXISTS trg_trading_workspace_no_delete
BEFORE DELETE ON trading_workspace_state BEGIN
  SELECT RAISE(ABORT,'Trading AI workspace state cannot be deleted');
END;
