# AI Virtual Office

Owner dashboard for the existing AI Operations HQ, serving PRB AI Company × Nara Quiet Studio and providing a link to the independent Trading AI workspace.

## Existing infrastructure to preserve

- Telegram webhook and command router in `backend/telegram-worker/src/index.js`.
- Cloudflare D1 schema and migrations in `backend/telegram-worker/migrations/`.
- Deployment, migration, tests, and webhook registration in `.github/workflows/deploy-worker.yml`.
- Existing task, agent, execution, QC, recovery, cost-control, artifact, and GitHub Draft Writer capabilities.
- Telegram remains usable as a parallel Owner control surface.

## Current app state

The frontend is a mobile-first prototype with some live Worker integration. The Worker exposes authenticated routes for Owner session, Agent registry, task listing, task details, and task creation. The AI Manager chat UI remains a task-creation interface, not a general conversational AI assistant. Some office, monitoring, and report views still contain demo or limited-scope content.

## Integration architecture

The existing Worker + D1 remain the source of truth. The browser uses Telegram WebApp Init Data to authenticate to the Worker. The Worker validates the signature and Owner identity and restricts requests to the exact GitHub Pages origin.

Do not create a second task manager, agent registry, approval ledger, or production database. Do not expose bot tokens, webhook secrets, Owner identifiers, provider API keys, or GitHub tokens in browser code.

## AI and cost policy

- Use only verified free-tier AI models during bootstrap.
- Maintain an explicit provider/model allowlist and quota guards.
- Never call paid model IDs or silently fall back to paid services.
- If free quota is exhausted, pause/queue the task and report the limit.
- No paid hosting, API, storage, subscription, or billing without separate explicit Owner approval.

## Current limitations

- AI Manager chat is not yet a general LLM conversation.
- Monitoring currently summarizes registry/task data, not full runtime telemetry.
- Account/finance reporting is not a complete financial ledger.
- Trading AI is a separate workspace and does not alter PRB/Nara task workspace constraints.
