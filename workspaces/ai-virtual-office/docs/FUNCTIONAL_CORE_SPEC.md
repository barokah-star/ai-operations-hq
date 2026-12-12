# AI Virtual Office — Functional Core Specification v1.0

## Purpose

This document defines the first real operational core for AI Virtual Office. It supersedes visual-first implementation priorities. The current frontend is a prototype with sample data; it must not represent sample values as live agent execution.

## Product boundary

- Owner device: Samsung Galaxy Note20.
- Primary owner interface: Telegram Bot + Telegram Mini App.
- Initial organization: PRB AI Company × Nara Quiet Studio.
- First coordinator: AI Manager.
- Initial agents: Research, Creative, Technical, Operations. Additional roles can be registered later.
- 3D office is optional and must never be required to submit, execute, review, or approve work.

## Core entities

### Owner
- id
- telegram_user_id
- display_name
- role (owner)
- active
- created_at

Only explicitly authorized Owner identities may issue operational commands or approve actions.

### Agent
- id
- name
- role
- description
- system_instructions
- allowed_tools
- status (idle, assigned, working, waiting_approval, unavailable, error)
- enabled
- created_at
- updated_at

Agent status must be derived from real task execution. Never display invented percentages as live progress.

### Task
- id
- title
- objective
- input_payload
- organization (PRB, Nara Quiet, Shared)
- priority (low, normal, high, urgent)
- status (queued, assigned, running, waiting_approval, completed, failed, cancelled)
- assigned_agent_id (nullable)
- created_by
- created_at
- updated_at
- started_at (nullable)
- completed_at (nullable)
- result_payload (nullable)
- error_summary (nullable)

### Approval
- id
- task_id
- action_type
- action_summary
- impact_summary
- proposed_payload
- status (pending, approved, rejected, expired)
- requested_at
- decided_at (nullable)
- decided_by (nullable)
- decision_note (nullable)

### TaskEvent
- id
- task_id
- event_type
- from_status (nullable)
- to_status (nullable)
- actor_type (owner, manager, agent, system)
- actor_id (nullable)
- message
- metadata
- created_at

Task events are append-only audit history.

## State transition rules

Allowed task transitions:
- queued -> assigned | cancelled
- assigned -> running | queued | cancelled | failed
- running -> waiting_approval | completed | failed | cancelled
- waiting_approval -> running | cancelled | failed
- failed -> queued | cancelled
- completed and cancelled are terminal for the initial release.

All transitions must be validated by the backend. The frontend must not directly set arbitrary statuses.

## Approval policy

Require Owner approval before:
- publishing or sending content externally;
- spending money, subscribing, upgrading, or invoking a paid provider;
- deleting or overwriting user data or production assets;
- changing credentials, permissions, security settings, or production infrastructure;
- sending messages to customers or third parties;
- any irreversible or materially consequential action.

Approval requests must show the proposed action, target, reason, expected effect, and relevant payload summary. Approval decisions must be auditable. A rejected action must not execute.

## Initial task lifecycle

1. Owner submits an instruction through Telegram or Mini App.
2. Backend authenticates the Owner and validates the request.
3. AI Manager classifies the task, organization, priority, and required capability.
4. Task is persisted as queued and an audit event is written.
5. A suitable enabled agent is assigned.
6. Agent execution starts only through an approved execution adapter.
7. Progress and events are persisted; failures are explicit.
8. Consequential actions create an approval request and pause execution.
9. Owner approves or rejects through an authenticated interface.
10. Final result or failure is sent to the Owner and retained in task history.

## First release implementation order

### Phase A — Backend foundation
- FastAPI application with health endpoint.
- Configuration loaded from environment variables.
- No secrets in frontend, source control, or logs.
- Request validation and structured error responses.
- Database migrations and schema.
- Server-side Owner authorization.

### Phase B — Task API
- Create task.
- List and filter tasks.
- Read task details and event history.
- Assign task to enabled agent.
- Perform validated state transitions.
- Cancel and manually retry eligible failed tasks.

### Phase C — Approval API
- Create approval request.
- List pending approvals.
- Approve or reject as authenticated Owner.
- Enforce that rejected/pending actions cannot execute.
- Record immutable decision events.

### Phase D — Telegram integration
- Bot webhook endpoint with secret validation.
- Mini App init-data validation on the server.
- Owner allowlist.
- Notifications for task created, approval requested, completed, and failed.
- Bot token stored only as server-side secret.

### Phase E — Agent execution
- Start with deterministic mock agents to verify routing and state transitions without paid model calls.
- Add provider adapters only after their current free quota, terms, limits, and data handling are verified.
- No automatic paid fallback.
- Tool permissions must be allowlisted per agent.

### Phase F — Mobile frontend
- Replace sample task and agent data with API responses.
- Provide loading, empty, offline, and error states.
- Provide create-task, task-detail, event-history, and approval screens.
- Mark any remaining mock agent as DEMO.
- Keep Lite/Dashboard usable without Three.js.

## Security requirements

- Validate Telegram init data server-side and enforce freshness.
- Authorize every owner-only endpoint.
- Use server-side secrets only.
- Apply rate limits and request size limits.
- Validate task input and tool arguments.
- Use least-privilege agent tool permissions.
- Prevent prompt content from changing authorization policy.
- Log security-relevant events without logging secrets.
- Use database row-level security if Supabase is selected.
- Do not expose service-role credentials to the browser.

## Free-first operating requirements

- Local development and deterministic tests before deployment.
- Supabase free tier only if the project remains within verified quotas and RLS is configured.
- No paid model or infrastructure call without explicit Owner approval.
- No payment method or automatic upgrade.
- When a free quota is exhausted, pause the affected feature rather than silently incurring charges.

## Acceptance tests

1. Unauthenticated user cannot create, list, assign, or approve Owner tasks.
2. Authenticated Owner can create a task and retrieve it.
3. Task creation creates an audit event.
4. Invalid state transitions are rejected.
5. Only enabled agents can receive new assignments.
6. Failed task can be manually retried according to policy.
7. Pending approval blocks the consequential action.
8. Rejected approval never executes the action.
9. Approval decision records Owner identity and timestamp.
10. Secrets do not appear in frontend assets or logs.
11. Mini App remains usable in Lite mode on a mobile viewport.
12. Demo data is visibly labelled and never counted as live execution.

## Definition of done for the first operational milestone

The Owner can submit a task from the Note20, see it persisted, assign it to an agent, follow real status changes and event history, receive a result or explicit failure, and approve/reject gated actions. The full flow passes automated tests. The release does not depend on 3D assets or paid services.
