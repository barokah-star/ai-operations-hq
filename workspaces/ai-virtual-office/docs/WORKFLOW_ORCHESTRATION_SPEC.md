# Workflow & Orchestration Foundation

## Purpose
Add an explicit, auditable workflow layer around the existing task system. The existing `tasks`, `task_runs`, `task_events`, parent-task links, and AI Manager plan remain canonical. This module extends them; it does not create a second task manager.

## Existing capabilities retained
- Owner-created tasks and workspace tags (HQ, PRB, NARA).
- Parent/subtask links and plan order from migration 0012.
- Agent routing and explicit dispatch.
- Task execution history, acceptance criteria, Owner review, failure diagnosis, and bounded repair proposals.

## New data model
- `workflow_runs`: one orchestrated run rooted at an existing task, with workspace, plan version, lifecycle, and bounded metadata.
- `workflow_run_tasks`: explicit membership and order for root and subtasks.
- `task_dependencies`: finish-to-start dependency edges between tasks in the same workflow.
- `task_assignment_events`: append-only history of assignment changes, including actor and reason.
- `workflow_events`: append-only lifecycle and orchestration audit trail.

## Invariants
1. A workflow inherits the root task's workspace.
2. Every task in a workflow must belong to that same workspace.
3. A task may not depend on itself.
4. Dependency edges must reference tasks registered in the same workflow.
5. Dependency cycles are rejected at insert time.
6. Dependency edges and audit history are immutable. A changed plan is represented by a new workflow plan/version, not silent edits.
7. Only one open workflow may exist for a root task at a time.
8. Workflow lifecycle transitions are constrained by the database.

## Execution semantics to implement in the runtime phase
- A task is eligible for dispatch only when all its finish-to-start dependencies are `COMPLETED`.
- A failed or cancelled dependency blocks downstream tasks and requires Owner-visible resolution.
- Dispatch records the previous and new agent, actor, and reason.
- A workflow becomes `WAITING_OWNER` when an approval gate is reached.
- Completion requires all required tasks to be completed and the Owner gate to be satisfied where applicable.
- Retry must be explicit, bounded, and separately recorded. Never retry non-idempotent or external actions automatically.

## Not included in this foundation
- Scheduler, cron, background workers, automatic dispatch, or automatic retries.
- Automatic task execution or provider/API calls.
- Automatic approval, publication, purchasing, payments, or external side effects.
- Cross-workspace dependencies or shared PRB/NARA task context.
- Changes to the production database or deployment.

## Acceptance criteria
- Existing task tables remain canonical.
- Workflow/task membership cannot cross workspace boundaries.
- Dependency graph rejects self-links and cycles.
- Workflow and assignment audit logs are append-only.
- Invalid workflow lifecycle transitions are rejected.
- No provider/API integration or production side effect is introduced.
