# Monitoring & Security Specification

## Purpose

This module extends the existing operational foundations. Task quality, incident diagnosis, bounded repair, and verification already exist in migrations 0005-0008. This module does not duplicate them. It adds a system-wide health, security-event, and alert record layer.

## New records

- `system_health_checks`: append-only point-in-time health observations by component, optional workspace, check type, status, latency, and bounded result metadata.
- `security_events`: append-only security outcomes such as rejected webhook requests, authentication failures, workspace access denials, and blocked tool permissions.
- `operational_alerts`: deduplicated alert state keyed by a stable fingerprint, with monotonic occurrence counters and explicit Owner acknowledgement/resolution.
- `monitoring_events`: append-only lifecycle history for health and alert observations.

## Existing controls retained

- Telegram webhook requests require the configured webhook secret.
- Dashboard API checks the exact configured dashboard origin and validates Telegram Mini App init data with HMAC, freshness, and Owner identity.
- Telegram commands are restricted to the configured Owner chat.
- Agent tool resolution checks Agent status, workspace allow-list, assignment status, tool status, and permission scope.
- Existing task incident analysis, repair proposal limits, and verification evidence remain canonical.

## Data handling requirements

1. Never store bot tokens, API keys, authorization headers, Telegram init data, raw webhook bodies, full prompts, or raw provider responses in monitoring/security metadata.
2. Store stable reason codes and bounded structured JSON, not arbitrary stack traces or request content.
3. Actor references must be pseudonymous internal references. Do not store Telegram chat IDs or user profile data in security events.
4. Keep workspace attribution explicit. Shared infrastructure observations may use HQ or null only when the check is genuinely global.
5. Health checks, security events, and monitoring events are append-only.
6. Alert identity is immutable. Repeated detections update occurrence count and last-seen timestamp; those counters cannot move backwards.
7. Alert acknowledgement and resolution must be Owner-attributed.
8. Alert delivery, automatic remediation, and policy changes are not implied by recording an alert.

## Security boundary findings

The current dashboard API validates exact Origin plus Telegram Mini App signed init data before serving API routes. The Telegram webhook checks its configured secret token. The Worker root health response is intentionally public and reveals only basic service/database configuration state. Future changes must preserve these boundaries.

## Scope of this foundation PR

- Database schema and SQLite integration tests only.
- No live health probe or scheduled monitoring job.
- No new public API endpoint or dashboard surface.
- No alert delivery to Telegram/email/webhook.
- No automatic blocking, quarantine, or remediation.
- No production D1 migration, Worker deployment, or secret/configuration changes.
