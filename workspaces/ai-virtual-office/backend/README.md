# AI Virtual Office Backend (MVP scaffold)

This is the first functional backend slice: SQLite persistence, Owner bearer-token guard, agent registry, task lifecycle, append-only task events, and approval decisions.

## Important boundaries

- Agent execution is NOT implemented. This backend records tasks and state transitions only.
- Approval decisions do NOT execute external actions. The response explicitly reports `not_executed_mock_core`.
- Telegram webhook and Mini App init-data validation are NOT implemented yet.
- This is a local development scaffold, not a public production deployment.
- Never commit a real Owner token or expose it to the browser.

## Run locally

Python 3.10+:

```bash
cd workspaces/ai-virtual-office/backend
python -m venv .venv
# activate the environment, then:
pip install -r requirements.txt
# set OWNER_API_TOKEN to a long random secret in the shell environment
uvicorn main:app --reload
```

Health check: `GET /health`

Protected endpoints require `Authorization: Bearer <OWNER_API_TOKEN>`.

Interactive API docs: `/docs` (do not expose publicly without authentication/network restrictions).

## First API routes

- `GET /agents`
- `GET /tasks`
- `POST /tasks`
- `GET /tasks/{task_id}`
- `POST /tasks/{task_id}/assign`
- `POST /tasks/{task_id}/transition?status=running`
- `POST /tasks/{task_id}/approvals`
- `GET /approvals`
- `POST /approvals/{approval_id}/approve`
- `POST /approvals/{approval_id}/reject`

## Before deployment

Add Telegram init-data verification, proper identity mapping, rate limits, HTTPS, CORS allowlist, database migration strategy, automated tests, backup/restore, and production secret management. Do not use a public unauthenticated deployment.
