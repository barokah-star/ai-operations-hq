# Runtime & Tool Registry Foundation

## Purpose
Create one governed catalog of runtime capabilities and explicit Agent grants. The existing Agent registry, task tables, workflow engine, Skills Engine, Memory Engine, Scheduler, provider allowlists, and Cost Controller remain canonical.

## Data model
- `runtime_tools`: immutable tool definitions, handler key, execution mode, required Agent permission scope, approval requirement, schemas, and lifecycle status.
- `agent_tool_assignments`: Owner-granted per-Agent capabilities with ACTIVE/PAUSED/REVOKED status.
- `tool_execution_records`: append-only evidence ledger for future and current tool execution attempts.

## Initial catalog
- `task_read`, `task_list`, `workflow_status`, and `artifact_list`: read-only internal capability definitions.
- `artifact_draft_create`: draft-write capability, PAUSED, requires approval, and not assigned.
- `external_publish`: reserved external-action capability, DISABLED handler, PAUSED, requires approval, and not assigned.

## Runtime policy
- An Agent must be ACTIVE, belong to the task workspace, have sufficient `permission_scope`, and hold an ACTIVE assignment for the tool.
- Permission hierarchy is READ < DRAFT < EXECUTE_INTERNAL < EXTERNAL_ACTION.
- EXTERNAL_ACTION is always denied by the foundation runtime. There is no publication, payment, purchase, customer contact, or external write handler.
- Tools with approval_required=true are denied until a separate explicit Owner approval mechanism exists. An assignment alone is not approval.
- Registry handler keys are a closed internal enum. There is no dynamic code, URL, shell, SQL, or arbitrary HTTP execution from tool metadata.
- Provider requests continue to have no tools attached. This module does not expose tools to model function calling and does not change provider configuration.
- All runtime tool use must be recorded in the append-only ledger before a future handler is allowed to perform work.

## Owner visibility
`/tools` lists the registry and current assignments. `/tools <agent_id>` shows the active tools for one Agent. The command requires configured `OWNER_CHAT_ID` to match the Telegram chat.

## Explicitly not included
No tool invocation endpoint, model function calling, arbitrary external integrations, shell/code execution, secrets access, automatic tool assignment, external side effects, paid API activation, production migration, or deployment.
