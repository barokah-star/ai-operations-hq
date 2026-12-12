# AI Virtual Office — MVP Delivery Checklist

Updated: 2026-12-12
Priority: usable operations before visual polish.

## Product constraint
Deliver a usable first version for the Owner using a Samsung Galaxy Note20 and Telegram. Use GitHub Pages for the mobile web UI where practical. Use only genuinely free tiers and open-source tools during the bootstrap phase. No paid API, cloud, hosting, storage, subscription, or automatic paid fallback. The Owner may reconsider paid capacity only after the business generates enough income and explicitly approves it.

## Definition of "first usable"
The first release is usable only when the Owner can:
1. Open the mobile dashboard.
2. Create a task and see its status persist in the backend.
3. Assign a task to an agent role.
4. Receive a clear status/report for the task.
5. Approve or reject actions that require Owner approval.
6. See failures and quota exhaustion honestly, without fake success.
7. Send a task from Telegram and receive a task ID/status response.

## Delivery sequence
### P0 — Stabilize the backend
- Review the existing FastAPI + SQLite scaffold.
- Add automated tests for authentication, task creation, assignment, valid/invalid status transitions, approval and rejection.
- Fix lifecycle edge cases before wiring the UI.
- Keep secrets in environment variables; never commit real tokens.

### P1 — Connect the mobile dashboard
- Replace hardcoded sample task/agent data with backend requests.
- Add loading, empty, error, and offline states.
- Configure Owner authentication safely. Do not put a long-lived Owner API token in public frontend JavaScript.
- Keep demo mode visibly separate from connected mode.

### P2 — Add real free-tier AI execution
- Build a provider adapter and allowlist of verified free model IDs.
- Evaluate Gemini API, Groq, and OpenRouter free models against current terms, rate limits, regional availability, and data policies.
- Use a simple first task: summarize/research a non-sensitive topic and return a structured report.
- Add quota guards, usage logs, timeout handling, and retry limits.
- Never call a paid model. On quota exhaustion, pause or queue and report the limit.

### P3 — Telegram command interface
- Add Telegram bot webhook or another supported update mechanism on a free hosting option.
- Validate Telegram webhook secret and Mini App init data server-side where applicable.
- Support a small command set first: /start, /help, /newtask, /status.
- Do not expose backend secrets in Telegram messages or browser code.

### P4 — End-to-end acceptance
- Owner submits task from Telegram.
- Backend persists it and assigns a task ID.
- Agent runner uses an allowlisted free model.
- Result and events are stored.
- Owner sees report and can approve/reject gated actions.
- Quota/network/provider errors are visible and do not masquerade as success.

## Explicitly deferred
- 3D office, Blender assets, character rigging/animation, room decoration.
- Multi-agent autonomy and complex workflow graphs.
- Paid hosting, paid API, paid model fallback, paid storage.
- Production deployment until security, persistence, and recovery are verified.

## Current known state
- GitHub Pages frontend exists but still uses demo/sample data.
- FastAPI + SQLite backend scaffold exists in backend/.
- Telegram bot/webhook and Mini App authentication are not implemented.
- AI provider adapter and real model execution are not implemented.
- Automated backend tests and deployment are not yet verified.
- Therefore the product is not yet an operational AI office.

## Working rule
Work on one deliverable at a time. After each change, report the exact file/commit, what is actually working, what is not tested, and the next concrete milestone. Do not claim completion based on documentation or code scaffolding alone.
