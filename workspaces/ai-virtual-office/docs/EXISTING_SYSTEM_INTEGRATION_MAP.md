# AI Virtual Office — Existing System Integration Map

Updated: 2026-12-25
Decision: adapt the app to the existing AI Operations HQ implementation. Do not rebuild the backend or Telegram gateway.

## System relationship

AI Virtual Office is the mobile-first Owner dashboard / command surface.
AI Operations HQ is the existing backend and operational infrastructure.
Telegram remains the Owner command and authentication channel.

## Existing components to preserve

- `backend/telegram-worker/src/index.js`: Cloudflare Worker Telegram webhook, command router, task operations, agent registry, and authenticated dashboard API.
- `backend/telegram-worker/migrations/`: D1 schema and incremental migrations.
- `.github/workflows/deploy-worker.yml`: tests, D1 migrations, Worker deployment, optional secrets, and Telegram webhook registration.
- `workspaces/ai-virtual-office/index.html` and `dashboard-live.js`: mobile-first dashboard presentation.
- `backend/telegram-worker/test/`: Worker security, dashboard authentication, and regression tests.

## Verified dashboard API

The Worker already exposes these authenticated routes:
- `GET /api/session`
- `GET /api/agents`
- `GET /api/tasks?limit=...`
- `GET /api/tasks/:id`
- `POST /api/tasks`

Dashboard authentication validates Telegram WebApp Init Data, checks the Owner identity, and restricts browser requests to the configured GitHub Pages origin. Responses use `cache-control: no-store`.

## Trading AI integration

Trading AI is an isolated workspace with its own state table and API read surface:
- `GET /api/trading/status`
- Initial mode: `RESEARCH`
- Initial connector: `INDODAX`, status `NOT_CONFIGURED`
- Live execution: disabled
- Account figures are unavailable until a read-only exchange connector is implemented and configured.

Trading state is deliberately not inserted into the existing `tasks.workspace` or `workspace_registry` enums, which currently support HQ, PRB, and NARA. Trading-specific records must remain in their own schema and must not silently widen or rewrite those established constraints.

## Security boundaries

- Do not call the Telegram webhook directly from browser JavaScript.
- Do not expose `BOT_TOKEN`, `WEBHOOK_SECRET`, `OWNER_CHAT_ID`, provider API keys, or GitHub tokens in frontend code.
- Exchange credentials must remain server-side and must never be returned by dashboard endpoints.
- Dashboard status is informational and read-only. It cannot create, approve, or execute orders.

## Deployment notes

- GitHub Pages workflow now includes `workspaces/trading-ai/**` and assembles the Trading AI page.
- The Worker route and D1 migration require the Worker deployment workflow to run before the page can return live workspace status.
- Changes on this feature branch are not live until separately reviewed, merged, and deployed. No production deployment is implied by repository commits.
