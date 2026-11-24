# Phase 1: Persistent Task Storage

**Status:** Design approved for implementation  
**Scope:** First durable capability for AI Operations HQ  
**Date:** 2026-11-25

## Objective

Replace the Telegram gateway's prototype-only task acknowledgements with durable task records. The Owner must be able to create a task, list recent tasks, inspect a task, and cancel a task through Telegram.

## Architecture decision

Use **Cloudflare D1 (SQLite)** for the first task database.

Reasons:
- The current backend is already a Cloudflare Worker.
- D1 binds directly to the Worker without a separate always-on database server.
- It keeps the initial deployment mobile-friendly and reduces operational overhead.
- The database layer can later be replaced or supplemented by PostgreSQL behind a repository interface if workload or relational requirements justify it.

This is an initial implementation choice, not a permanent lock-in. The Master Blueprint's PostgreSQL candidate remains valid for a later growth stage.

## First task lifecycle

`CREATED -> READY -> IN_PROGRESS -> COMPLETED`

Additional states supported in the data model:
- `CANCELLED`
- `FAILED`
- `WAITING_INPUT`
- `REVISION`

The first release only creates tasks as `CREATED`, lists them, shows their details, and allows cancellation while they are not completed. AI execution is explicitly out of scope for this phase.

## Telegram commands

- `/task <instruction>`: create and persist a task.
- `/tasks`: list the latest 10 tasks.
- `/task_<id>`: inspect a task by its short ID.
- `/cancel <id>`: cancel a task that has not started.

The command syntax will be refined during implementation to avoid conflicts with Telegram command parsing.

## Data separation

Every task has a workspace:
- `HQ`
- `PRB`
- `NARA`

The database schema includes timestamps, status, priority, owner chat ID, and source channel. Future migrations can add project, agent assignment, dependencies, result files, cost, and audit events.

## Security

- Telegram webhook secret validation remains mandatory.
- Owner-only access should be enabled with `OWNER_CHAT_ID`.
- Bot token, webhook secret, and owner ID must never be committed to Git.
- SQL queries must use prepared/bound parameters.
- No AI execution, external publishing, spending, or destructive operation is enabled by this phase.

## Deployment sequence

1. Create the D1 database once.
2. Apply the SQL migration.
3. Add the D1 binding to `wrangler.toml`.
4. Deploy the Worker.
5. Verify create/list/detail/cancel from the Owner's Telegram account.
6. Only then proceed to Agent Registry and execution queue.

## Acceptance criteria

- A task survives Worker redeployments.
- `/task` returns a task ID.
- `/tasks` lists saved tasks.
- A task can be inspected by ID.
- Cancellation updates the stored status.
- Non-owner Telegram chats cannot read or mutate tasks when owner restriction is enabled.
- Invalid commands and database errors return safe, understandable messages.
