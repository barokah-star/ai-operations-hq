# AI Operations HQ: Completion Blueprint

## Delivery principles
- The default branch is production. All feature work is performed on a feature branch and reviewed through a draft pull request.
- AI inference is disabled by default. No provider secret, billing setting, or budget is changed by deployment.
- A successful model response is a draft deliverable, never an automatic approval.
- Owner approval is required for external publication, spending, destructive changes, secrets, production configuration, and business/canon decisions.
- Every task, run, artifact, memory mutation, repair proposal, and approval must be attributable to an owner, agent, timestamp, and task ID.

## Runtime lifecycle
1. Intake: create a task with workspace, owner, title, instruction, and acceptance criteria.
2. Planning: classify task type, select a specialist, estimate risk, and prepare a bounded plan.
3. Context: retrieve only owner-scoped, active memory relevant to the workspace and specialist.
4. Execution: invoke the configured provider with timeout, output cap, request ID, and explicit cost gate.
5. Artifact: persist every successful result as a content-hashed draft artifact.
6. Quality: check required structure, length, criteria coverage, policy constraints, and evidence. Semantic review must be labeled as model-assisted and never silently treated as proof.
7. Recovery: classify failures, propose a bounded repair, and require explicit application permission for external changes.
8. Verification: re-run relevant checks and compare evidence with the acceptance criteria.
9. Delivery: return artifact references and concise report to Telegram; optionally create a draft GitHub PR.
10. Closure: Owner approves, requests revision, or cancels. Completion is auditable.

## Agent responsibilities
- HQ Orchestrator: intake, classification, delegation, dependency tracking, status reporting.
- PRB Operations: barber operations, marketing, customer experience, stock and ecommerce workflows.
- Nara Creative: horror IP, scripts, storyboards, production briefs and content packaging.
- Platform Engineer: repository changes, backend, integrations, infrastructure and technical documentation.
- Research Analyst: research plans, source-backed comparisons, evidence and uncertainty.
- QA Reviewer: acceptance criteria, structural and semantic review, defect reports. QA cannot approve on behalf of Owner.

## Memory model
Memory must be explicit, owner-scoped, workspace-scoped and attributable. Separate durable facts from task-specific context. Support active and archived states, retrieval limits, audit events, and correction history. Never retrieve another owner's memory. Secrets, credentials, payment details and sensitive personal information are not valid agent memory.

## Risk and approval gates
| Action | Default |
|---|---|
| Draft text, analysis, plans | May execute within configured limits |
| Create task artifact | Allowed, marked DRAFT |
| Create branch and draft PR | Allowed only through explicit command or approved workflow |
| Merge PR or deploy production | Owner approval |
| Publish, message customers, spend money | Owner approval |
| Change secrets, permissions, billing, destructive data | Owner approval |
| Update durable memory | Owner-directed and auditable |

## Cost controls
- Provider defaults to disabled.
- Paid execution requires both explicit enablement and a positive monthly budget.
- Provider pricing must be reconciled before cost estimates are presented as authoritative.
- Record tokens, provider, model, usage metadata, and estimated cost where known. Unknown cost remains unknown, not zero.
- A free-tier label is not a guarantee of zero cost. Account plan, included quota, overage rules and current usage must be checked before activation.
- Deployment must not activate inference.

## Completion phases
A. Runtime foundations: provider adapters, explicit opt-in, task execution, artifact persistence, owner-scoped context.
B. Specialist operations: role-specific prompts, workspace policies, delegation and structured outputs.
C. Quality and recovery: deterministic validators, model-assisted review, bounded retries, verification evidence.
D. Tool execution: scoped GitHub/file tools, dry-run previews, allowlists, idempotency and approval gates.
E. Operations: Telegram summaries, task queue visibility, retries, monitoring, cost reporting and backup/restore.
F. Final verification: unit, integration, migration, security, workflow and end-to-end tests. Test only after implementation phases are complete, then fix defects and repeat.

## Explicit limitations until later phases
A model call without tools cannot edit repositories, browse, publish or manipulate files. Routing a task is not execution. A successful response is not proof that the task met every criterion. A draft PR is not a merged or deployed change. Autonomy is introduced progressively and remains bounded by risk gates.
