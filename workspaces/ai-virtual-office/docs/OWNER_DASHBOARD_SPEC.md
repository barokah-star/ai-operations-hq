# Owner Dashboard Foundation

## Purpose
Connect the existing AI Virtual Office to authenticated, read-only Worker data and remove misleading demo metrics from operational views.

## Existing API contract
The Worker already exposes these routes behind exact dashboard Origin validation and Telegram Mini App init-data HMAC/freshness/Owner validation:
- `GET /api/session`: authenticated Owner session and service/database state.
- `GET /api/agents`: Agent registry rows.
- `GET /api/tasks?limit=1..50`: latest Owner-scoped tasks.
- `GET /api/tasks/:uuid`: Owner-scoped task detail and recent runs.
- `POST /api/tasks`: creates an ordinary task record only; it does not dispatch or execute an Agent.

This module consumes only the three existing GET collection/session routes. It does not add endpoints, migrations, secrets, or database writes.

## Dashboard behavior
- Home summary counts come from the authenticated Agent registry and latest 30 task rows.
- Agent ACTIVE is explicitly a registry state, not proof of runtime execution.
- Task counts describe only the latest 30 returned tasks, not a lifetime total.
- Monitor presents registry and task summaries, not runtime health telemetry.
- Reports explicitly identifies unavailable finance, approval, artifact, and alert data rather than fabricating metrics.
- The existing 3D office is decorative and its character activity labels remain demo-only.
- AI Chat remains a simulation; task creation is available only through the existing task form/API flow.

## Security and privacy
- All dashboard data requests are GET-only and use Telegram Mini App init data in the request header.
- Owner authorization remains server-side in the existing Worker. No client-supplied Owner ID is trusted.
- No init data, tokens, prompts, or provider responses are stored by this module.
- Live values are HTML-escaped before insertion.
- No write, dispatch, execution, approval, publishing, or payment action is added.

## Explicitly out of scope
No production D1 migration, Worker deployment, GitHub Pages deployment, AI provider activation, paid API, or new secret/configuration is part of this PR.

## Acceptance
1. Summary metrics are calculated from API-returned rows only.
2. Empty and unavailable data are represented honestly.
3. Monitor labels registry state separately from runtime health.
4. Reports do not invent cost/approval/alert data.
5. All new dashboard rendering escapes untrusted values.
6. Existing Telegram Mini App authentication and exact-Origin checks remain unchanged.
