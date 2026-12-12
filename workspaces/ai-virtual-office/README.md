# AI Virtual Office Prototype

Telegram Mini App prototype for PRB AI Company × Nara Quiet Studio.

## Product direction

Functional-first, visual-later. The office is an operational control surface, not a 3D demo. The Samsung Galaxy Note20 is the Owner Command Center for Telegram, task review, monitoring, and approvals. It is not expected to run desktop 3D tools or heavy AI workloads.

## Current prototype scope

- Mobile-first single-page interface for Telegram Mini Apps.
- Home, Office, AI Chat, Task Board, Monitoring, and Reports views.
- Lightweight isometric office placeholder and demo agent/task data.
- Display modes: 3D placeholder, Lite, and Dashboard.
- Telegram WebApp SDK bootstrap (ready and expand) when opened inside Telegram.

## Important current limitations

This repository currently contains a frontend prototype. It does not yet provide:
- Secure Telegram init-data validation or real Owner authorization.
- A connected Telegram bot command/notification workflow.
- FastAPI backend or task orchestrator.
- Persistent real task/agent/approval data.
- Live AI model execution or working agent tools.
- Real monitoring, reporting, or cost accounting.

All agent statuses, percentages, and tasks currently shown in the prototype are sample data. Do not treat them as live execution. The office view is a lightweight placeholder, not the final interactive 3D scene.

## Backend scaffold added\n\nAn initial FastAPI + SQLite scaffold now exists in `backend/`. It includes a guarded Owner API, agent registry, task creation/list/detail, assignment, validated status transitions, task event history, and approval decision records. Agent execution, Telegram authentication/webhook, frontend API wiring, automated tests, and production deployment are still pending. Approval endpoints only record decisions and do not execute external actions. See `backend/README.md`.\n\n## Functional-first implementation sequence

1. Define task, agent, approval, status, report, and audit-log contracts.
2. Build secure Owner control through Telegram bot + Mini App launch validation.
3. Implement persistent task intake, assignment, status transitions, and history.
4. Add an agent registry and deterministic/mock agents to test orchestration without paid model calls.
5. Add approval gates, notifications, reports, logs, and free-tier usage limits.
6. Test the full task lifecycle on the Samsung Galaxy Note20.
7. Only after the operational flow works, progressively add Three.js rooms, GLB assets, and character animations.

## Cost and safety rules

- Free/open-source tools and free quotas first.
- No paid API, cloud instance, storage tier, or subscription without explicit Owner approval.
- No automatic paid-model fallback.
- Keep bot tokens, service keys, and privileged credentials on the server, never in GitHub Pages frontend code.
- Require Owner approval for external, destructive, financial, publishing, or otherwise consequential actions.
- If a free quota is exhausted, pause the affected feature or use a genuinely free alternative. Never silently upgrade.

## Development

Serve this folder with any static HTTP server, then open index.html. For Telegram testing, configure a Telegram bot Mini App URL over HTTPS. Before enabling real Owner actions, validate Telegram init data on the backend and enforce server-side authorization.
