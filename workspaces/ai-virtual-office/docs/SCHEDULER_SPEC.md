# Scheduler Foundation

## Purpose
Provide an auditable, Owner-controlled recurring schedule registry for AI Operations HQ. The scheduler materializes due occurrences into ordinary tasks. It does not execute Agents or call AI providers.

## Data model
- `schedules`: immutable definition (Owner chat, workspace, instruction, interval, next due time) and mutable lifecycle (PAUSED/ACTIVE/COMPLETED).
- `schedule_occurrences`: one immutable record per scheduled time, linked to the created task. Unique schedule/time and task constraints provide idempotency.
- `schedule_events`: append-only Owner/Scheduler audit trail.

## Owner controls
Telegram `/schedule list` lists only the requesting Owner's schedules.
`/schedule add <HQ|PRB|NARA> <interval_minutes> <instruction>` creates a PAUSED schedule. Intervals must be multiples of five minutes, from 5 minutes to 7 days.
`/schedule enable <id>` explicitly activates it.
`/schedule pause <id>` pauses it. Pausing never deletes history or already-created tasks.

## Runtime boundary
- Cloudflare Cron is configured for a five-minute tick.
- The scheduled handler is inert unless Worker variable `SCHEDULER_ENABLED` is exactly `true`.
- Each due occurrence creates a normal `CREATED` task and an immutable occurrence/event record in one D1 batch, then advances next_run_at from the prior scheduled time. Missed intervals are caught up one occurrence per tick, not burst-created.
- A maximum of 10 due schedules are considered per tick.
- Scheduled tasks are not dispatched, executed, approved, published, or sent to external systems.
- Existing task ownership, workspace separation, workflow orchestration, provider allowlists, and Cost Controller gates remain in force.

## Safety
- New schedules start PAUSED.
- Only the configured Owner Telegram chat can manage schedules.
- Schedule definitions and audit history cannot be rewritten; create a new schedule to change its definition.
- No API keys, paid providers, billing, production migration, or deployment are added by this PR.
- The Cron trigger will only become active after an explicitly approved deployment, and the handler additionally requires `SCHEDULER_ENABLED=true`.
