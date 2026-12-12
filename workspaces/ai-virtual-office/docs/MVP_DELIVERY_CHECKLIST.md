# AI Virtual Office — MVP Delivery Checklist

Updated: 2026-12-12
Priority: connect and verify the existing system, not rebuild it.

## Single source of truth

- Backend: existing Cloudflare Worker in `backend/telegram-worker/`.
- Database: existing Cloudflare D1 migrations.
- Command interface: existing Telegram HQ Bot.
- Dashboard: `workspaces/ai-virtual-office/`, currently a demo frontend awaiting API integration.
- Deployment: existing `.github/workflows/deploy-worker.yml`.

## Delivery sequence

### P0 — Verify existing deployment
- Check Worker health endpoint and Telegram `/status`.
- Check latest GitHub Actions deployment and test results.
- Verify D1 migrations are applied.
- Run existing `npm test` safety/integrity suite.
- Do not recreate the bot, Worker, database, or task manager.

### P1 — Add dashboard API to existing Worker
- Add authenticated read routes for tasks, agents, reports, provider status, and task details/results.
- Add narrowly scoped mutation routes for task creation and allowed task actions.
- Reuse existing Worker functions and D1 schema.
- Validate Telegram Mini App init data or another secure Owner session server-side.
- Never expose bot token, webhook secret, Owner identifiers, AI API key, or GitHub token to frontend JavaScript.
- Do not call `POST /telegram` from the browser.

### P2 — Connect the mobile dashboard
- Replace hardcoded demo data with API requests.
- Add loading, empty, error, offline, and disconnected states.
- Clearly label demo mode when backend is not connected.
- Test on Note20 portrait viewport.

### P3 — Enable one verified free AI model
- Verify provider's exact free model ID, quotas, regional access, and data-use terms.
- Configure server-side credentials only.
- Enforce model allowlist, usage caps, timeouts, and bounded output.
- On quota exhaustion, pause/queue and report. Never call a paid model.

### P4 — End-to-end acceptance
- Submit from Telegram and dashboard.
- Confirm both interfaces see the same D1 task record.
- Dispatch and execute through existing Worker.
- Confirm result, event history, QC and approval behavior.
- Confirm quota/network errors do not masquerade as success.

## Removed / deferred scope

- Retired separate FastAPI + SQLite scaffold because it was not connected to the existing deployment.
- Defer 3D office, Blender assets, character rigging/animation, and room decoration.
- Do not add a second task manager, agent registry, approval ledger, or database.
- No paid hosting, API, storage, subscription, or paid fallback.

## Working rule

For every change, report exact file/commit, what actually works, what was tested, what remains unverified, and the next concrete milestone. Never claim completion based on documentation or scaffolding alone.
