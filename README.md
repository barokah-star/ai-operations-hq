# AI Operations HQ

Shared operational infrastructure for PRB AI Company × Nara Quiet Studio.

## Product architecture

- **AI Operations HQ** is the existing backend and operations layer.
- **Telegram HQ Bot** is the existing Owner command and notification channel.
- **AI Virtual Office** is the mobile-first Owner dashboard being connected to the existing backend.
- **Cloudflare Worker + D1** are the backend and operational database of record.
- **Samsung Galaxy Note20** is the Owner control device, not a compute server.

## Existing system

- Telegram webhook and command router: `backend/telegram-worker/src/index.js`
- D1 schema and migrations: `backend/telegram-worker/migrations/`
- Worker deployment and webhook registration: `.github/workflows/deploy-worker.yml`
- Worker safety/integrity tests: `backend/telegram-worker/test/`
- Mobile Owner dashboard: `workspaces/ai-virtual-office/`
- Integration map: `workspaces/ai-virtual-office/docs/EXISTING_SYSTEM_INTEGRATION_MAP.md`

## Current direction

Do not rebuild the Telegram bot, task manager, agent registry, approval ledger, or database. Continue by verifying the existing deployment, adding authenticated dashboard API routes to the existing Worker, and connecting the frontend to those routes.

The dashboard currently contains demo/sample UI data and has not yet been wired to an authenticated Worker REST API. The Worker already processes operational commands through Telegram's webhook, but the dashboard API is a remaining integration task.

## Cost policy

- Use free/open-source services and verified free-tier AI models during bootstrap.
- No paid API, paid model fallback, paid hosting, storage, subscription, or billing without separate explicit Owner approval.
- When a free quota is exhausted, pause/queue and report the limit.
- Keep all secrets server-side. Never put bot tokens, webhook secrets, provider keys, or GitHub tokens in frontend assets.

## Workspaces

- `workspaces/ai-virtual-office/`: Owner dashboard.
- `workspaces/prb/`: PRB tools and BarokahOS.
- `workspaces/nara/`: Nara Quiet workspace.

## Development rule

Reuse what exists. Verify before rebuilding. Remove only confirmed-unused duplicate paths. Report what is implemented, tested, deployed, and still unverified separately.
