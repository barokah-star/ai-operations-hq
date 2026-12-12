# AI Virtual Office — Free-First Production Plan v2.1

## Operating principle

Build function before visual polish. AI Virtual Office is the mobile-first Owner interface for the existing AI Operations HQ. Reuse the deployed Telegram Worker and Cloudflare D1 rather than building a second backend.

## Existing infrastructure

| Component | Current role |
|---|---|
| Samsung Galaxy Note20 | Owner control device |
| Telegram HQ Bot | Existing command and notification channel |
| Telegram Mini App SDK | Frontend launch context |
| Cloudflare Worker | Existing webhook, command router, task/agent/execution logic |
| Cloudflare D1 | Existing operational database |
| GitHub repository | Source control and version history |
| GitHub Actions | Existing Worker deployment and D1 migration workflow |
| GitHub Pages | Static frontend hosting |
| AI provider adapter | Existing Worker execution integration point, requires verified free provider config |
| Three.js | Optional 3D enhancement, deferred |

## Cost policy

- Use genuinely free tiers and open-source tools during bootstrap.
- Free-tier AI APIs are allowed when their current terms, quotas, region availability, and data policies are verified.
- Never call paid model IDs or enable paid fallback.
- Do not configure payment methods, billing, paid hosting, storage, or subscriptions without separate explicit Owner approval.
- When free quota is exhausted, pause/queue and report the limit.
- Keep secrets server-side and never in GitHub Pages assets.

## Priority sequence

1. Verify existing Telegram Worker deployment, Telegram `/status`, D1 migrations, and GitHub Actions.
2. Run existing safety/integrity tests and fix defects.
3. Add authenticated dashboard REST routes to the existing Worker, reusing D1 and business logic.
4. Connect the Mini App frontend to those routes and remove demo-only behavior from connected mode.
5. Configure one verified free-tier AI model and test a non-sensitive task.
6. Validate end-to-end parity between Telegram and dashboard.
7. Only then resume optional 3D office assets and animation.

## Retired duplicate path

The separate FastAPI + SQLite scaffold under `workspaces/ai-virtual-office/backend/` was not part of the existing Worker/D1 deployment path and created a competing backend direction. It has been removed. The Cloudflare Worker and D1 remain the sole backend of record for this product.

## Deferred

3D scene polish, Blender assets, character rigging/animation, multi-agent autonomy, and any paid infrastructure. These do not block the first operational release.

## Definition of functional done

Owner can use Telegram or the Note20 dashboard to submit a task, view the same D1-backed record, dispatch work through the existing Worker, receive a result or explicit failure, inspect event/QC history, and approve/reject gated actions. All paths are tested and no paid service is invoked.
