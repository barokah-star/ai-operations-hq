# AI Virtual Office — Functional Core Specification v1.1

## Purpose

Define the operational behavior of the AI Virtual Office as the Owner dashboard for the existing AI Operations HQ. This specification adapts the current system; it does not authorize rebuilding existing infrastructure.

## Product boundary

- Owner device: Samsung Galaxy Note20.
- Primary command channel already implemented: Telegram HQ Bot.
- Dashboard: AI Virtual Office mobile web app / Telegram Mini App.
- Backend of record: existing Cloudflare Worker at `backend/telegram-worker/`.
- Operational database: existing Cloudflare D1 and its migrations.
- Existing agent/task/execution/QC/recovery/artifact logic must be reused.

## Core records and behavior

Logical concepts include Owner, Agent, Task, TaskRun, TaskEvent, Review, Approval/decision, Artifact, and CostPolicy. Map these concepts to the existing D1 schema and Worker functions. Do not create a parallel schema/database merely to match this document.

Owner authorization must be enforced server-side. Dashboard routes must not trust client-supplied Owner IDs.

## Existing operational capabilities

The Worker already includes Telegram command routing for task intake/list/detail, agent listing and dispatch, execution, results, QC review, approval/rejection, diagnosis, bounded repair proposals, verification, artifacts, reports, provider/cost status, and optional GitHub draft PR creation. Preserve these capabilities and their current safety boundaries.

## Dashboard integration requirements

1. Add authenticated dashboard REST routes to the existing Worker.
2. Reuse the existing D1 queries and task/agent/execution logic rather than duplicating it.
3. Expose only the minimum data/actions required by the UI.
4. Validate Owner authorization on every protected route.
5. Keep all secrets server-side.
6. Add request validation, rate limits, safe error responses, and audit events for mutations.
7. Replace demo/sample task and agent values in the frontend with live API data.
8. Clearly distinguish connected, demo, loading, empty, offline, and error states.
9. Keep Telegram commands working as a parallel control path.

The current Worker has `POST /telegram` and public `GET /` health response. It does not yet have the authenticated dashboard REST API. Never send dashboard requests directly to the Telegram webhook.

## AI provider and execution policy

- Reuse the existing Worker execution adapter and cost controls.
- Configure only exact model IDs currently verified to have a free tier.
- Enforce a provider/model allowlist server-side.
- Never use paid models, paid fallback, or automatic billing.
- On quota exhaustion, pause/queue the task and return a clear status.
- Review provider terms, regional availability, quotas, and data retention before use.
- Do not send sensitive customer/personal data to an AI provider without an explicit data-handling review.

## Approval and safety policy

Publishing, sending messages externally, spending money, destructive changes, credential/permission changes, and other consequential actions require Owner approval. Existing QC and approval behavior must be tested before exposing it in the dashboard. A dashboard button must never bypass server-side policy.

## Delivery sequence

### Phase A — Verify existing foundation
- Check live Worker health and Telegram `/status`.
- Inspect GitHub Actions deployment status and D1 migration state.
- Run the existing Worker safety/integrity test suite.
- Fix existing Worker defects before adding new surface area.

### Phase B — Dashboard API on existing Worker
- Add authenticated read routes for tasks, agents, reports, provider status, and task details/results.
- Add narrowly scoped mutation routes for task creation and allowed actions.
- Reuse existing business logic and D1. No second database.
- Authenticate Mini App requests server-side using validated Telegram init data or another secure Owner session mechanism. Never put a permanent Owner API token in public JavaScript.

### Phase C — Connect the frontend
- Replace hardcoded sample data with Worker API responses.
- Add loading, empty, error, offline, and disconnected states.
- Keep demo mode visibly separate from connected mode.
- Test on Note20 portrait viewport.

### Phase D — Free-tier AI execution
- Verify one free provider/model and its current terms/limits.
- Configure server-side secrets only.
- Run a non-sensitive test task.
- Add quota guards, bounded timeout/output, usage logging, and clear quota-exhausted behavior.
- Never call paid models.

### Phase E — End-to-end acceptance
- Submit through Telegram and dashboard.
- Confirm both surfaces read the same D1 task record.
- Dispatch/execute using the existing Worker.
- Verify result, event history, QC, and approval behavior.
- Confirm errors and quota limits are visible and no unsafe action bypasses approval.

### Phase F — Optional visual office
Only after the operational flow works reliably. 3D is not required for task submission, execution, review, or approval.

## Acceptance tests

1. Unauthenticated dashboard requests cannot read or mutate Owner data.
2. Authorized Owner can retrieve tasks/agents from the existing D1-backed Worker.
3. Dashboard task creation appears in Telegram task list and vice versa.
4. Invalid task actions are rejected server-side.
5. Only enabled/eligible agents can receive assignments.
6. Failed execution and quota exhaustion are reported honestly.
7. Approval-gated actions cannot execute before approval.
8. Rejected actions never execute.
9. Secrets never appear in frontend assets or logs.
10. Dashboard remains usable in Lite mode on Note20.
11. Demo data is never represented as live execution.

## Definition of done

The Owner can use Telegram or the Note20 dashboard to submit a task, see the same persisted record, dispatch work through the existing Worker, receive a result or explicit failure, inspect history, and approve/reject gated actions. Tests pass and the system uses only approved free services.
