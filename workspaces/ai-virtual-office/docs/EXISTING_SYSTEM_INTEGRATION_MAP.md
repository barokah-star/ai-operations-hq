# AI Virtual Office — Existing System Integration Map

Updated: 2026-12-12
Decision: adapt the app to the existing AI Operations HQ implementation. Do not rebuild the backend or Telegram gateway.

## System relationship

AI Virtual Office is the mobile-first Owner dashboard / command surface.
AI Operations HQ is the existing backend and operational infrastructure.
Telegram remains the already-built Owner command and notification channel.

## Existing components to preserve

- `backend/telegram-worker/src/index.js`: Cloudflare Worker Telegram webhook, command router, task operations, agent registry, execution commands, quality/recovery commands, artifacts, GitHub draft writer.
- `backend/telegram-worker/migrations/`: D1 schema migrations, including task execution, cost controls, quality control, bounded repair, verification, and task artifacts.
- `.github/workflows/deploy-worker.yml`: test, D1 migration, Worker deployment, optional secrets, and Telegram webhook registration.
- `backend/telegram-worker/test/safety.test.js`: current safety/integrity checks.
- `workspaces/ai-virtual-office/index.html`: existing mobile-first UI and Telegram WebApp SDK bootstrap. It currently has demo/sample UI data and no backend fetch integration.
- `workspaces/ai-virtual-office/backend/`: separate FastAPI + SQLite scaffold. This is not the authoritative backend for the existing Telegram Worker deployment and must not be duplicated into the production flow without a deliberate migration decision.

## Integration target

Use the existing Cloudflare Worker + D1 as the source of truth for tasks, agents, task runs, events, reviews, artifacts, and cost policy.

The AI Virtual Office frontend should become a presentation/control layer over that system:
1. Read task, agent, report, and provider status from authenticated Worker API routes.
2. Submit task creation and allowed state/dispatch actions to the Worker.
3. Display execution status, result, QC/review state, and artifacts.
4. Keep approval and sensitive actions server-side with Owner authorization.
5. Keep Telegram commands working; the dashboard complements Telegram rather than replacing it.

## Important API gap

The Worker currently exposes Telegram webhook handling at `POST /telegram` and a public health response at `GET /`. Its business operations are currently dispatched from Telegram messages inside `handleMessage`; there is no authenticated dashboard REST API in the inspected Worker source yet.

Do not call the Telegram webhook directly from browser JavaScript. Do not expose `BOT_TOKEN`, `WEBHOOK_SECRET`, `OWNER_CHAT_ID`, provider API keys, or GitHub tokens in the frontend.

The next backend change should add a narrowly scoped, authenticated dashboard API to the existing Worker, reusing the existing D1 functions and authorization model. It should not create a second database or parallel task manager.

## Telegram integration state

The existing workflow deploys the Worker and calls Telegram `setWebhook` when `BOT_TOKEN` and `WEBHOOK_SECRET` repository secrets are present. The frontend includes Telegram WebApp SDK bootstrap code. These facts confirm implementation/configuration paths, not live deployment health. Verify live status separately using Telegram `/status` and the Worker health endpoint.

## AI provider integration

AI execution already has a provider adapter path in the Worker. Preserve it and adapt it to the Owner's free-tier-only rule:
- Allow only exact model IDs verified as free at configuration time.
- Reject provider/model combinations outside the allowlist.
- Do not set OpenAI or another paid provider as an implicit default.
- Never enable paid fallback or billing.
- If a free quota is exhausted, return a clear paused/limited state and retain the task for later.
- Review the current execution mode and cost-policy checks before enabling a provider.

## Implementation order

1. Verify current Worker deployment, Telegram `/status`, D1 migrations, and current GitHub Actions status.
2. Review and test existing Worker task/execution functions and safety tests.
3. Add authenticated REST endpoints to the existing Worker for the dashboard. Keep all secrets server-side.
4. Replace frontend demo data with calls to those endpoints; add loading, empty, error, and disconnected states.
5. Configure one verified free-tier AI model and run a non-sensitive end-to-end test.
6. Retain Telegram as a working parallel control surface; validate task/result parity between Telegram and dashboard.

## Explicitly do not do

- Do not recreate Telegram bot/webhook.
- Do not replace Cloudflare D1 with the separate FastAPI SQLite scaffold.
- Do not create a second task manager, agent registry, or approval ledger.
- Do not redesign or build the 3D office before core operations work.
- Do not enable any paid provider, paid fallback, or paid infrastructure.
