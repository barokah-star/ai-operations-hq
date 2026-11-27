-- PRB Admin recordkeeping tables. Isolated from HQ task tables.
CREATE TABLE IF NOT EXISTS prb_settings (
  setting_key TEXT PRIMARY KEY,
  setting_value TEXT NOT NULL,
  updated_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP
);
CREATE TABLE IF NOT EXISTS prb_income (
  id TEXT PRIMARY KEY,
  record_date TEXT NOT NULL,
  branch INTEGER NOT NULL CHECK (branch BETWEEN 0 AND 2),
  barber TEXT NOT NULL,
  adult_qty INTEGER NOT NULL DEFAULT 0 CHECK (adult_qty >= 0),
  child_qty INTEGER NOT NULL DEFAULT 0 CHECK (child_qty >= 0),
  bald_qty INTEGER NOT NULL DEFAULT 0 CHECK (bald_qty >= 0),
  color_qty INTEGER NOT NULL DEFAULT 0 CHECK (color_qty >= 0),
  adult_price INTEGER NOT NULL DEFAULT 0,
  child_price INTEGER NOT NULL DEFAULT 0,
  bald_price INTEGER NOT NULL DEFAULT 0,
  color_price INTEGER NOT NULL DEFAULT 0,
  total INTEGER NOT NULL CHECK (total >= 0),
  cash_amount INTEGER NOT NULL DEFAULT 0 CHECK (cash_amount >= 0),
  qris_amount INTEGER NOT NULL DEFAULT 0 CHECK (qris_amount >= 0),
  note TEXT NOT NULL DEFAULT '',
  created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
  updated_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP
);
CREATE INDEX IF NOT EXISTS idx_prb_income_date_branch ON prb_income(record_date, branch);
CREATE TABLE IF NOT EXISTS prb_cash (
  id TEXT PRIMARY KEY,
  record_date TEXT NOT NULL,
  branch INTEGER NOT NULL CHECK (branch BETWEEN 0 AND 2),
  entry_type TEXT NOT NULL CHECK (entry_type IN ('in','out')),
  amount INTEGER NOT NULL CHECK (amount > 0),
  note TEXT NOT NULL,
  created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP
);
CREATE INDEX IF NOT EXISTS idx_prb_cash_date_branch ON prb_cash(record_date, branch);
