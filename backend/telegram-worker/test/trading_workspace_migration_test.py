import sqlite3
from pathlib import Path

migration = Path(__file__).with_name("..").joinpath("migrations", "0022_trading_workspace_foundation.sql").resolve()
db = sqlite3.connect(":memory:")
db.executescript(migration.read_text(encoding="utf-8"))

row = db.execute(
    "SELECT id, mode, connector_id, connector_status, live_enabled FROM trading_workspace_state"
).fetchone()
assert row == ("TRADING_AI", "RESEARCH", "INDODAX", "NOT_CONFIGURED", 0), row

try:
    db.execute("UPDATE trading_workspace_state SET mode='LIVE' WHERE id='TRADING_AI'")
    raise AssertionError("LIVE mode must remain disabled by default")
except sqlite3.IntegrityError:
    pass

try:
    db.execute("UPDATE trading_workspace_state SET live_enabled=1 WHERE id='TRADING_AI'")
    raise AssertionError("LIVE must not be enabled without LIVE_READY connector")
except sqlite3.IntegrityError:
    pass

try:
    db.execute("DELETE FROM trading_workspace_state WHERE id='TRADING_AI'")
    raise AssertionError("Trading workspace state must be protected from deletion")
except sqlite3.IntegrityError:
    pass

print("Trading AI migration: research-only defaults and safety constraints OK")
