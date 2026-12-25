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

## Runtime behavior implemented in this branch
- `/orchestrate <root-task-id>` persists the workflow run, root/subtask membership, sequential finish-to-start dependencies, initial specialist assignments, and audit events in one D1 batch.
- Migration `0016` backfills existing parent/subtask plans into workflow runs and dependency chains, so plans created before this module are not left outside the new runtime gate.
- `/dispatch <task-id>` refuses workflow root tasks, refuses duplicate dispatch of an already-ready workflow subtask, and checks every prerequisite is `COMPLETED` before routing.
- `/execute <task-id>` repeats the dependency/workflow-state check so direct command calls cannot bypass the gate. Existing provider and cost-controller checks remain in force.
- Successful execution moves the workflow to `WAITING_OWNER`. `/approve` records Owner approval; the workflow returns to `READY` for the next step, or becomes `COMPLETED` after every subtask is approved.
- `/reject` records the Owner decision and returns the workflow to `READY` for a revision dispatch.
- Execution failure marks the workflow `FAILED`; cancelling a subtask or root marks it `CANCELLED`. Downstream tasks remain blocked.
- `/workflow <task-id>` displays workflow state, step progress, task statuses, and assigned Agents.
- No automatic retries are performed. Recovery remains an explicit Owner decision and is not an automatic replay of external side effects.

## Not included in this module
- Scheduler, cron, background workers, automatic dispatch, or automatic retries.
- Automatic Agent execution or new provider/API integration. Manual `/orchestrate` and `/execute` continue to use the existing provider and cost-controller gates.
- Automatic approval, publication, purchasing, payments, or external side effects.
- Cross-workspace dependencies or shared PRB/NARA task context.
- Changes to the production database or deployment.

## Acceptance criteria
- Existing task tables remain canonical.
- Workflow/task membership cannot cross workspace boundaries.
- Dependency graph rejects self-links and cycles.
- Workflow and assignment audit logs are append-only.
- Invalid workflow lifecycle transitions are rejected.
- No new provider/API integration or production side effect is introduced.


## Validation and deployment boundary
- Regression coverage includes the dependency guard's blocked/allowed states and static checks for orchestration persistence, dispatch gating, execution gating, Owner approval, failure, and cancellation paths.
- A test-only GitHub Actions workflow runs the Node safety suite and SQLite migration integration check on pull requests and main-branch pushes; it has no deployment job.
- Latest completed run passed: 36/36 Node tests and the SQLite workflow migration/backfill integration checks.
- Migration `0016` has not been applied to production and Worker code has not been deployed. Merge/deployment must follow the existing stacked PR approval sequence.
