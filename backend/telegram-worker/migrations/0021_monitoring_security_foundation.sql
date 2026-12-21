-- Monitoring & Security foundation.
-- Append-only operational evidence; no raw secrets, request bodies, prompts, or personal identifiers.

CREATE TABLE IF NOT EXISTS system_health_checks (
  id TEXT PRIMARY KEY,
  workspace TEXT REFERENCES workspace_registry(id) ON DELETE RESTRICT,
  component TEXT NOT NULL CHECK (length(trim(component)) BETWEEN 1 AND 80),
  check_type TEXT NOT NULL CHECK (check_type IN ('LIVENESS','READINESS','DEPENDENCY','SCHEDULE','QUEUE','DATABASE')),
  status TEXT NOT NULL CHECK (status IN ('HEALTHY','DEGRADED','UNHEALTHY','UNKNOWN')),
  latency_ms INTEGER CHECK (latency_ms IS NULL OR latency_ms>=0),
  result_code TEXT NOT NULL DEFAULT '' CHECK (length(result_code)<=100),
  details_json TEXT NOT NULL DEFAULT '{}' CHECK (
    json_valid(details_json) AND json_type(details_json)='object' AND length(details_json)<=2000
  ),
  checked_at TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ','now'))
);

CREATE TABLE IF NOT EXISTS security_events (
  id TEXT PRIMARY KEY,
  workspace TEXT REFERENCES workspace_registry(id) ON DELETE RESTRICT,
  event_type TEXT NOT NULL CHECK (event_type IN (
    'AUTH_SUCCESS','AUTH_FAILURE','OWNER_CHECK_FAILURE','WEBHOOK_REJECTED',
    'ORIGIN_REJECTED','RATE_LIMIT_TRIGGERED','WORKSPACE_ACCESS_DENIED',
    'TOOL_PERMISSION_DENIED','SUSPICIOUS_INPUT_REJECTED',
    'CONFIGURATION_GUARD_TRIGGERED','INTEGRITY_VIOLATION'
  )),
  severity TEXT NOT NULL CHECK (severity IN ('INFO','WARNING','HIGH','CRITICAL')),
  outcome TEXT NOT NULL CHECK (outcome IN ('ALLOWED','DENIED','BLOCKED','OBSERVED')),
  actor_type TEXT NOT NULL DEFAULT 'SYSTEM' CHECK (actor_type IN ('OWNER','AGENT','SYSTEM','EXTERNAL')),
  actor_ref TEXT NOT NULL DEFAULT '' CHECK (length(actor_ref)<=80),
  component TEXT NOT NULL CHECK (length(trim(component)) BETWEEN 1 AND 80),
  correlation_id TEXT NOT NULL DEFAULT '' CHECK (length(correlation_id)<=80),
  details_json TEXT NOT NULL DEFAULT '{}' CHECK (
    json_valid(details_json) AND json_type(details_json)='object' AND length(details_json)<=2000
  ),
  occurred_at TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ','now'))
);

CREATE TABLE IF NOT EXISTS operational_alerts (
  id TEXT PRIMARY KEY,
  fingerprint TEXT NOT NULL UNIQUE CHECK (length(trim(fingerprint)) BETWEEN 1 AND 160),
  workspace TEXT REFERENCES workspace_registry(id) ON DELETE RESTRICT,
  component TEXT NOT NULL CHECK (length(trim(component)) BETWEEN 1 AND 80),
  alert_type TEXT NOT NULL CHECK (alert_type IN (
    'HEALTH_DEGRADED','HEALTH_UNAVAILABLE','AUTH_ANOMALY',
    'REPEATED_FAILURE','SCHEDULER_STALLED','DATABASE_INTEGRITY',
    'POLICY_VIOLATION','RESOURCE_THRESHOLD'
  )),
  severity TEXT NOT NULL CHECK (severity IN ('INFO','WARNING','HIGH','CRITICAL')),
  status TEXT NOT NULL DEFAULT 'OPEN' CHECK (status IN ('OPEN','ACKNOWLEDGED','RESOLVED','SUPPRESSED')),
  title TEXT NOT NULL CHECK (length(trim(title)) BETWEEN 1 AND 160),
  summary_code TEXT NOT NULL DEFAULT '' CHECK (length(summary_code)<=100),
  occurrence_count INTEGER NOT NULL DEFAULT 1 CHECK (occurrence_count>=1),
  first_seen_at TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ','now')),
  last_seen_at TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ','now')),
  acknowledged_by TEXT CHECK (acknowledged_by IS NULL OR acknowledged_by='OWNER'),
  acknowledged_at TEXT,
  resolved_by TEXT CHECK (resolved_by IS NULL OR resolved_by='OWNER'),
  resolved_at TEXT,
  CHECK ((status='ACKNOWLEDGED' AND acknowledged_by='OWNER' AND acknowledged_at IS NOT NULL)
      OR status<>'ACKNOWLEDGED'),
  CHECK ((status='RESOLVED' AND resolved_by='OWNER' AND resolved_at IS NOT NULL)
      OR status<>'RESOLVED')
);

CREATE TABLE IF NOT EXISTS monitoring_events (
  id TEXT PRIMARY KEY,
  workspace TEXT REFERENCES workspace_registry(id) ON DELETE RESTRICT,
  alert_id TEXT REFERENCES operational_alerts(id) ON DELETE RESTRICT,
  event_type TEXT NOT NULL CHECK (event_type IN (
    'HEALTH_CHECK_RECORDED','ALERT_OPENED','ALERT_REPEATED',
    'ALERT_ACKNOWLEDGED','ALERT_RESOLVED','ALERT_SUPPRESSED'
  )),
  component TEXT NOT NULL CHECK (length(trim(component)) BETWEEN 1 AND 80),
  details_json TEXT NOT NULL DEFAULT '{}' CHECK (
    json_valid(details_json) AND json_type(details_json)='object' AND length(details_json)<=2000
  ),
  created_at TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ','now'))
);

CREATE INDEX IF NOT EXISTS idx_health_component_time
  ON system_health_checks(component,checked_at DESC);
CREATE INDEX IF NOT EXISTS idx_health_workspace_time
  ON system_health_checks(workspace,checked_at DESC);
CREATE INDEX IF NOT EXISTS idx_security_events_time
  ON security_events(occurred_at DESC);
CREATE INDEX IF NOT EXISTS idx_security_events_severity
  ON security_events(severity,occurred_at DESC);
CREATE INDEX IF NOT EXISTS idx_security_events_workspace
  ON security_events(workspace,occurred_at DESC);
CREATE INDEX IF NOT EXISTS idx_operational_alerts_status
  ON operational_alerts(status,severity,last_seen_at DESC);
CREATE INDEX IF NOT EXISTS idx_operational_alerts_workspace
  ON operational_alerts(workspace,status,last_seen_at DESC);
CREATE INDEX IF NOT EXISTS idx_monitoring_events_time
  ON monitoring_events(created_at DESC);

CREATE TRIGGER IF NOT EXISTS trg_health_checks_no_update
BEFORE UPDATE ON system_health_checks BEGIN
  SELECT RAISE(ABORT,'health check records are append-only');
END;
CREATE TRIGGER IF NOT EXISTS trg_health_checks_no_delete
BEFORE DELETE ON system_health_checks BEGIN
  SELECT RAISE(ABORT,'health check records are append-only');
END;

CREATE TRIGGER IF NOT EXISTS trg_security_events_no_update
BEFORE UPDATE ON security_events BEGIN
  SELECT RAISE(ABORT,'security events are append-only');
END;
CREATE TRIGGER IF NOT EXISTS trg_security_events_no_delete
BEFORE DELETE ON security_events BEGIN
  SELECT RAISE(ABORT,'security events are append-only');
END;

CREATE TRIGGER IF NOT EXISTS trg_monitoring_events_no_update
BEFORE UPDATE ON monitoring_events BEGIN
  SELECT RAISE(ABORT,'monitoring events are append-only');
END;
CREATE TRIGGER IF NOT EXISTS trg_monitoring_events_no_delete
BEFORE DELETE ON monitoring_events BEGIN
  SELECT RAISE(ABORT,'monitoring events are append-only');
END;

CREATE TRIGGER IF NOT EXISTS trg_alert_identity_immutable
BEFORE UPDATE OF fingerprint,workspace,component,alert_type,title,first_seen_at ON operational_alerts BEGIN
  SELECT RAISE(ABORT,'alert identity is immutable');
END;
CREATE TRIGGER IF NOT EXISTS trg_alert_occurrence_monotonic
BEFORE UPDATE OF occurrence_count,last_seen_at ON operational_alerts
WHEN NEW.occurrence_count<OLD.occurrence_count OR NEW.last_seen_at<OLD.last_seen_at BEGIN
  SELECT RAISE(ABORT,'alert occurrence counters cannot move backwards');
END;
CREATE TRIGGER IF NOT EXISTS trg_alert_no_delete
BEFORE DELETE ON operational_alerts BEGIN
  SELECT RAISE(ABORT,'operational alerts cannot be deleted');
END;

-- No health checks, security events, alerts, or monitoring events are seeded.
-- No cron probe, alert delivery, or runtime telemetry is activated by this migration.
