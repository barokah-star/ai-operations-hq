# AI Virtual Office

Owner dashboard for the existing AI Operations HQ serving PRB AI Company × Nara Quiet Studio.

## Product direction

Functional first, visual later. This is not a new backend or a replacement Telegram bot. It is the mobile-first command and monitoring interface for the operational system already in this repository.

Owner device: Samsung Galaxy Note20.
Existing command channel: Telegram HQ Bot.
Existing backend of record: Cloudflare Worker in `backend/telegram-worker/`.
Existing operational database: Cloudflare D1.

## Existing infrastructure to preserve

- Telegram webhook and command router in `backend/telegram-worker/src/index.js`.
- Cloudflare D1 schema and migrations in `backend/telegram-worker/migrations/`.
- Deployment, migration, tests, and webhook registration in `.github/workflows/deploy-worker.yml`.
- Existing task, agent, execution, QC, recovery, cost-control, artifact, and GitHub Draft Writer capabilities.
- Telegram remains usable as a parallel Owner control surface.

## Current app state

The frontend at `index.html` is a mobile-first prototype. It bootstraps the Telegram WebApp SDK, but task/agent/chat/monitoring content still contains demo data and is not connected to the Worker API.

The Worker currently handles operational commands through Telegram's `POST /telegram` webhook. Its public `GET /` route is a health response. The inspected Worker does not yet expose an authenticated REST API for dashboard data/actions. The Mini App must not call the Telegram webhook directly.

## Integration architecture

The existing Worker + D1 remain the single source of truth. Add authenticated dashboard API routes to that Worker, reusing its existing database and business logic. Then connect the frontend to those routes.

Do not create a second task manager, agent registry, approval ledger, or production database. Do not expose bot tokens, webhook secrets, Owner identifiers, provider API keys, or GitHub tokens in browser code.

The separate FastAPI + SQLite scaffold has been retired because it was not used by the existing deployment path. It must not be reintroduced as a parallel production backend without an explicit architecture decision.

## AI and cost policy

- Use only verified free-tier AI models during bootstrap.
- Maintain an explicit provider/model allowlist and quota guards.
- Never call paid model IDs or silently fall back to paid services.
- If free quota is exhausted, pause/queue the task and report the limit.
- Keep sensitive PRB/customer/personal data away from providers until data-use and retention terms are reviewed.
- No paid hosting, API, storage, subscription, or billing without separate explicit Owner approval.

## Development order

1. Verify the existing Worker deployment, Telegram `/status`, D1 migrations, and GitHub Actions deployment status.
2. Test the existing Worker command/task/execution functions and safety tests.
3. Add secure dashboard REST routes to the existing Worker.
4. Replace frontend demo data with live Worker API responses and add loading/error/offline states.
5. Configure one verified free-tier model and run a non-sensitive end-to-end task.
6. Validate parity between Telegram and dashboard.
7. Resume optional Three.js/3D polish only after operations work.

## Explicitly deferred

3D room polish, Blender assets, character rigging/animation, and complex autonomous workflows. They are not required for the first useful release.
