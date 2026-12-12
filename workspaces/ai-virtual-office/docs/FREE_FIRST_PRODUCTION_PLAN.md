# AI Virtual Office — Free-First Production Plan v2.0

## Operating principle

Build function before visual polish. The office is an operating interface for PRB AI Company × Nara Quiet Studio; its 3D appearance is optional and must not block useful operations.

The Samsung Galaxy Note20 is the Owner Command Center only. It opens the Telegram Mini App, issues instructions, reviews results, and approves sensitive actions. Do not assume it can run desktop Blender or heavy AI workloads.

Use free/open-source software and free quotas first. No paid API, cloud instance, storage tier, domain, or subscription may be activated without explicit Owner approval. Never silently fall back to a paid model or service.

## Updated priority

1. Owner command and notification flow through Telegram.
2. Mobile-first Mini App with real task list, task details, statuses, and reports.
3. Secure backend and Owner authentication/authorization.
4. Task orchestration: intake, classification, assignment, queue, retry/error state, and audit history.
5. Agent registry: each agent has a defined role, instructions, allowed actions, and output format.
6. Approval gates for external, destructive, financial, publishing, or otherwise consequential actions.
7. Usage/cost guardrails, logs, and operational monitoring.
8. Only after the above work reliably: optional isometric 3D office, room assets, character rigging, and animation.

## Device and service roles

| Component | Role | Cost rule |
|---|---|---|
| Samsung Galaxy Note20 | Owner control interface | Mobile UI, Telegram, review and approvals; no heavy compute |
| Telegram Bot API | Commands and notifications | Free API use; bot token kept server-side |
| Telegram Mini App | Mobile-first control panel | Static web app; validate Telegram init data server-side |
| GitHub repository | Source control, docs, version history | Free tier first |
| GitHub Pages | Static Mini App hosting where suitable | Free tier first; no secrets in frontend |
| FastAPI | Backend API and orchestration | Open-source; host only on approved free infrastructure |
| Supabase | Optional database/auth/realtime | Free tier only; monitor quotas and secure RLS |
| n8n | Optional workflow automation | Prefer self-host/free options; no paid hosted plan without approval |
| AI model access | Optional reasoning/generation | Free access only until Owner approves paid budget |
| Three.js | Optional 3D runtime | Free/open-source; not a blocker for operations |
| Blender / mobile 3D tools | Optional asset production | Defer desktop Blender; use phone-compatible tools only if useful |

## Functional-first milestones

### M0 — Product rules and safe operating boundaries
- Define Owner, agent, task, approval, status, and report concepts.
- Define actions that always require Owner approval.
- Keep demo/sample data clearly labelled; never present it as live execution.

### M1 — Owner control surface
- Telegram bot receives Owner commands and sends notifications.
- Mini App opens from Telegram and works on the Note20 portrait viewport.
- Owner can view tasks, open task details, and inspect status.
- Authentication and authorization are validated server-side before real actions.

### M2 — Task management
- Create, classify, assign, pause, cancel, and complete tasks.
- Track queued, assigned, running, waiting_approval, completed, failed, and cancelled states.
- Record timestamps, assignee, inputs, outputs, errors, and retry history.
- Provide a clear manual retry path; avoid infinite retry loops.

### M3 — Agent operations
- Store agent profiles, roles, instructions, allowed tools, and output contracts.
- Start with deterministic/mock agents to test orchestration without paid model calls.
- Add real model providers using ongoing free tiers only, after verifying the provider's current quota, terms, and data handling. The Owner has approved free-tier API usage in principle; this is not approval for paid billing.
- No automatic paid fallback.

### M4 — Approval, reporting, and observability
- Approval requests show action, reason, expected effect, and relevant payload.
- Owner can approve or reject; record who decided and when.
- Show activity log, task results, failures, quota usage, and cost estimate.
- Keep secrets out of the Mini App and GitHub Pages frontend.

### M5 — Optional visual office
- Add the isometric 3D scene only after the core task flow works end-to-end.
- Keep Lite/Dashboard mode as the reliable default on the Note20.
- Treat room models and animated characters as progressive enhancement, not prerequisites.

## Definition of functional done

The first useful release is complete when the Owner can use the Note20 to submit a task, see it safely recorded, assign it to a defined agent, follow its status, receive a result or failure report, and approve/reject gated actions. All displayed data must be real or explicitly labelled demo. The system must remain usable without a 3D scene and without paid services.

## Cost and safety guardrails

- Do not enter payment details or enable paid billing without explicit Owner approval.
- Do not configure automatic fallback to paid AI models.
- Enforce manual approval before external, destructive, financial, publishing, or other consequential actions.
- Apply rate limits, input validation, authorization checks, and audit logging.
- Monitor free-tier database, bandwidth, function, and storage quotas.
- If a free quota is exhausted, pause the affected feature or use a viable free alternative; do not silently upgrade.
- Prefer small, testable vertical slices over broad unverified implementations.


## Free AI API policy — Owner clarification (2026-12-12)

The Owner explicitly prefers using real AI APIs when a provider offers a free tier. Do not restrict the product to mock agents merely to avoid all APIs. Mock agents are for deterministic testing; real free-tier models should be integrated after their terms and limits are checked.

Initial providers to evaluate:
- Google Gemini API free tier.
- Groq Free plan.
- OpenRouter models explicitly marked `:free`.

Provider choice is not permanent. Verify current availability, per-model rate limits, daily/token quotas, account eligibility, regional restrictions, and data-use terms immediately before integration. Free does not mean unlimited, guaranteed uptime, or suitable for sensitive data.

Implementation requirements:
- Maintain a provider/model allowlist containing only verified free-tier model IDs.
- Add hard quota/rate-limit guards and usage logging.
- Never send a request to a paid model ID.
- Disable paid billing and paid fallback paths; do not ask for or store payment details.
- On quota exhaustion, pause or queue the task, use another verified free model if configured, or return a clear limit-reached status.
- Do not route sensitive PRB/customer/personal data to a provider until its data-use and retention terms are reviewed.
- Re-check provider terms and free quotas periodically because they can change.
- Keep a provider adapter layer so a free provider can be replaced without rewriting task orchestration.
