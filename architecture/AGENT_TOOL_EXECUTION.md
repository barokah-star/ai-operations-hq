# Agent Tool Execution and GitHub Workspace

**Status:** Implementation blueprint  
**Date:** 2026-11-26  
**Policy:** zero-cost-first; no paid AI activation without explicit Owner approval.

## Objective

Give AI Operations HQ agents a controlled way to create work artifacts and propose code/document changes, while keeping the Owner in control of production changes.

## Important current limitation

The Telegram Worker currently supports task storage, deterministic routing, optional LLM text execution, task history, and baseline quality/recovery records. Its LLM call has no external tools. The current Worker does not have a GitHub credential, general file writer, shell, or code execution sandbox. Therefore /dispatch is routing only, and /execute is unavailable while AI provider execution is disabled.

A GitHub connector available to the Owner in ChatGPT is not automatically available inside the deployed Cloudflare Worker.

## Target workflow
1. Owner submits a task through Telegram.
2. Task Analyzer prepares a brief, acceptance criteria, workspace, inputs, and allowed resource scope.
3. Execution Agent creates a draft artifact in an isolated workspace or branch.
4. Deterministic validators inspect required files, schema, links, tests, and policy constraints.
5. QC returns PASS, FAIL, NEEDS_OWNER_REVIEW, or BLOCKED with evidence.
6. Risky changes are presented as a draft Pull Request or reviewable artifact.
7. Owner approves before merge, publishing, external sending, spending, or production changes.
8. Verification records post-approval evidence and audit events.

## GitHub integration design

### Credential

Use a dedicated GitHub App installation token where practical, or a narrowly scoped fine-grained PAT as an initial bridge. Store it only as a Cloudflare Worker secret named GITHUB_TOKEN; never place it in D1, source code, Telegram messages, task output, or logs.

Minimum repository permissions should be limited to the target private repository and only the required contents/pull-request operations. Prefer contents read/write and pull requests read/write. Do not grant organization administration or Actions secrets access.

The GitHub Actions deployment workflow may transfer an explicitly configured GITHUB_TOKEN secret to the Worker, but this must be added as a separate optional step. The token is not currently configured.

### Workspace allowlist
- workspaces/prb/
- workspaces/nara/
- artifacts/

Production code changes must use a separate branch and Pull Request. Never let an agent write directly to main for code changes.

## Tool operations
- github.read_file: read an allowlisted path.
- github.create_draft_file: create a new file in an isolated branch.
- github.update_draft_file: update a file only when its current blob SHA matches.
- github.create_pull_request: open a draft PR for Owner review.
- artifact.store: store a generated document and metadata in D1.
- artifact.read: retrieve an artifact by task ID.

Do not expose arbitrary HTTP, shell, unrestricted GitHub API, repository deletion, secret management, or force-push tools to agents.

## Approval policy
Owner approval is mandatory before merging a Pull Request, writing to production branches or deployment configuration, changing secrets/permissions/security controls, publishing or sending external content, spending money, deleting or overwriting approved artifacts, or changing approved PRB business rules or Nara Quiet canon.

Draft artifacts in an allowlisted workspace may be created automatically if reversible and auditable. Every write records task ID, agent ID, path, branch, commit SHA, timestamp, and validation evidence.

## Zero-cost-first execution modes
1. Manual/Owner-assisted execution: the Owner or ChatGPT performs work and stores artifacts. No model API is called by the Worker.
2. Deterministic Worker operations: templates, validation, formatting, and safe metadata operations. No LLM token usage.
3. LLM execution: remains OFF until a provider, exact model, current free-tier/billing conditions, and cost guard are explicitly approved. A chat product free plan does not imply free API access.

## Implementation stages
### Stage A: Artifact ledger
- Add D1 artifact metadata table.
- Add Telegram commands to list and retrieve task artifacts.
- Store artifact body in D1 only within a defined size limit, or store large files in object storage when configured.
- Record provenance and content hash.

### Stage B: GitHub draft writer
- Add optional GITHUB_TOKEN secret and health status that reveals only configured/not configured.
- Implement strict path allowlist and branch naming.
- Write only to dedicated task branches.
- Create draft Pull Requests; no auto-merge.

### Stage C: Deterministic QC
- Validate artifact path, size, required metadata, and content hash.
- Run project tests for code changes.
- Return evidence and never infer semantic PASS from a successful API response.

### Stage D: Agent tool orchestration
- Add a tool-calling model adapter only after an approved provider is available.
- Expose only allowlisted tools and validate every tool argument server-side.
- Enforce execution timeout, output cap, cost guard, task ownership, and per-task tool-call budget.

## Acceptance criteria
- A task can store and retrieve a named artifact.
- Artifacts are linked to task ID and workspace.
- GitHub writes cannot escape the workspace allowlist.
- Code changes are proposed on a branch and draft PR, never silently merged.
- No secret appears in D1 records, Telegram output, or logs.
- Paid execution remains OFF by default.
- QC evidence is persisted and Owner approval remains explicit.