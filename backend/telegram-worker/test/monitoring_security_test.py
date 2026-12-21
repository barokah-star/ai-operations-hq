from pathlib import Path
import sqlite3

ROOT = Path(__file__).resolve().parents[1]
MIGRATION = ROOT / "migrations" / "0021_monitoring_security_foundation.sql"

db = sqlite3.connect(":memory:")
db.execute("PRAGMA foreign_keys = ON")
db.executescript("""
CREATE TABLE workspace_registry (id TEXT PRIMARY KEY);
INSERT INTO workspace_registry VALUES ('HQ'),('PRB'),('NARA');
""")
db.executescript(MIGRATION.read_text(encoding="utf-8"))

# Health checks are append-only and workspace-scoped.
db.execute("""INSERT INTO system_health_checks
 (id,workspace,component,check_type,status,latency_ms,result_code)
 VALUES ('h1','HQ','telegram-worker','READINESS','HEALTHY',18,'READY')""")
assert db.execute("SELECT status FROM system_health_checks WHERE id='h1'").fetchone()[0] == "HEALTHY"

# Security events store structured, bounded metadata and are append-only.
db.execute("""INSERT INTO security_events
 (id,workspace,event_type,severity,outcome,actor_type,actor_ref,component,correlation_id,details_json)
 VALUES ('s1','PRB','WORKSPACE_ACCESS_DENIED','HIGH','DENIED','AGENT','agent-hash-1',
 'runtime-tool-registry','corr-1','{"reason_code":"WORKSPACE_SCOPE_MISMATCH"}')""")
assert db.execute("SELECT outcome FROM security_events WHERE id='s1'").fetchone()[0] == "DENIED"

# Alert lifecycle is Owner-attributed and the occurrence counter is monotonic.
db.execute("""INSERT INTO operational_alerts
 (id,fingerprint,workspace,component,alert_type,severity,title,summary_code)
 VALUES ('a1','hq:worker:readiness','HQ','telegram-worker','HEALTH_UNAVAILABLE',
 'CRITICAL','Worker readiness failed','DB_UNAVAILABLE')""")
db.execute("""UPDATE operational_alerts SET status='ACKNOWLEDGED',
 acknowledged_by='OWNER',acknowledged_at='2026-12-21T10:00:00Z'
 WHERE id='a1'""")
db.execute("""UPDATE operational_alerts SET occurrence_count=2,
 last_seen_at=strftime('%Y-%m-%dT%H:%M:%fZ','now','+1 minute') WHERE id='a1'""")
db.execute("""INSERT INTO monitoring_events
 (id,workspace,alert_id,event_type,component,details_json)
 VALUES ('m1','HQ','a1','ALERT_ACKNOWLEDGED','telegram-worker','{"actor":"OWNER"}')""")
assert db.execute("SELECT status,occurrence_count FROM operational_alerts WHERE id='a1'").fetchone() == ("ACKNOWLEDGED",2)

def must_fail(sql, message):
    try:
        db.execute(sql)
    except sqlite3.IntegrityError:
        return
    raise AssertionError(message)

must_fail("UPDATE system_health_checks SET status='UNHEALTHY' WHERE id='h1'", "health check update accepted")
must_fail("DELETE FROM system_health_checks WHERE id='h1'", "health check delete accepted")
must_fail("UPDATE security_events SET outcome='ALLOWED' WHERE id='s1'", "security event update accepted")
must_fail("DELETE FROM security_events WHERE id='s1'", "security event delete accepted")
must_fail("UPDATE monitoring_events SET event_type='ALERT_RESOLVED' WHERE id='m1'", "monitoring event update accepted")
must_fail("DELETE FROM monitoring_events WHERE id='m1'", "monitoring event delete accepted")
must_fail("DELETE FROM operational_alerts WHERE id='a1'", "operational alert delete accepted")
must_fail("UPDATE operational_alerts SET occurrence_count=1 WHERE id='a1'", "alert occurrence rollback accepted")
must_fail("""INSERT INTO security_events
 (id,workspace,event_type,severity,outcome,component)
 VALUES ('bad','UNKNOWN','AUTH_FAILURE','HIGH','DENIED','gateway')""", "unknown workspace accepted")
must_fail("""INSERT INTO security_events
 (id,event_type,severity,outcome,component,details_json)
 VALUES ('bad-json','AUTH_FAILURE','HIGH','DENIED','gateway','[]')""", "non-object metadata accepted")

print("Monitoring & Security SQLite integration checks passed.")
