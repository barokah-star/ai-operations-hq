# AI Operations HQ Telegram Gateway

Cloudflare Worker gateway and task command center for AI Operations HQ.

## Current capabilities

- Telegram webhook with secret-token validation
- Owner-only chat restriction through `OWNER_CHAT_ID`
- D1-backed task creation, listing, dispatch, and task details
- Agent Registry
- Task execution history and audit events
- Bounded AI execution with a 45-second request timeout and 1,200-token output cap
- Provider status command that never reveals credentials

## Telegram commands

- `/start`, `/help`
- `/status`
- `/task <instruction>`, `/tasks`, `/taskinfo <id>`, `/cancel <id>`
- `/agents`, `/dispatch <id>`
- `/work <instruction>`, `/workprb <instruction>`, `/worknara <instruction>`, `/workstatus`
- `/remember <scope> <judul | informasi>`, `/memories <scope>`, `/forgetmemory <id>`
- `/toolread <task-id> <tool | input>`, `/toolruns <task-id>`
- `/subtask <parent-id> <instruksi>`, `/subtasks <parent-id>`, `/hqreport`
- `/revisions <task-id>`, `/retry <task-id>`, `/retrylog <task-id>`
- `/execute <id>`, `/taskresult <id>`
- `/deliver <task-id> <title | content>`, `/artifacts <task-id>`, `/artifactget <task-id> <artifact-id>`
- `/ghstatus`, `/ghdraft <task-id> <path | title | content>`
- `/provider`, `/providers`
- `/prb <instruction>`, `/nara <instruction>`, `/report`

## Zero-cost-first policy

AI execution remains disabled by default. API-based providers require `AI_API_KEY` and `AI_MODEL`; Cloudflare Workers AI requires the native `AI` binding and explicit `AI_MODEL`. No provider is called while `AI_EXECUTION_MODE=disabled`. Do not add paid API credentials until the Owner explicitly approves a budget.

The architecture supports two request formats:

1. `responses`: OpenAI Responses API.
2. `chat_completions`: OpenAI-compatible Chat Completions endpoints offered by some providers.

Provider compatibility does not mean a provider is free. Free-tier eligibility, quotas, rate limits, model names, and terms must be checked with the provider before configuring it. Never assume an API is free because its chat website has a free plan.

## Provider configuration

Set these as GitHub Actions repository secrets only after Owner approval:

- `AI_API_KEY`: provider API key
- `AI_MODEL`: exact model identifier
- `AI_PROVIDER`: provider label for logs, e.g. `openai`, `gemini-compatible`, `groq-compatible`
- `AI_API_URL`: full endpoint URL for non-default endpoints
- `AI_API_MODE`: `responses` or `chat_completions`

For OpenAI, the default endpoint is `https://api.openai.com/v1/responses` and mode is `responses`.

For an OpenAI-compatible endpoint, configure its documented chat-completions URL and set mode to `chat_completions`. Confirm that the provider supports Bearer authentication and the request fields used by this Worker before enabling it.

Secrets are transferred to Cloudflare Worker through the GitHub Actions deploy workflow. Never commit credentials or paste them into source files.

## Deployment

GitHub Actions applies D1 migrations, deploys the Worker, and configures only optional secrets that have been explicitly added to the repository.

## Security and cost controls

- AI calls do not happen until credentials and model are configured.
- Each execution has a 45-second timeout.
- Output is capped at 1,200 tokens.
- Task result and error records are stored in D1.
- No automatic retries, autonomous spending, publishing, or destructive external actions.
- Owner approval is required before enabling paid API use.


## Provider registry

The `/providers` command lists provider integration candidates and required API formats. The registry is informational: it does not assert that a provider is currently free, enabled, or available in every region. Confirm current provider terms and quotas before use.

- OpenAI: Responses API adapter.
- Gemini and Groq: OpenAI-compatible Chat Completions adapter, only where the provider documents compatibility.
- Cloudflare Workers AI: native `env.AI.run()` adapter is included; inference remains disabled until explicitly configured.
- Local models: require a reachable endpoint and compute owned/managed by the Owner.

The Owner's zero-cost-first policy remains in force. No paid provider may be enabled without explicit budget approval.

## Task artifact ledger

Draft deliverables can be stored against an Owner-owned task using `/deliver`. The content is limited to 7,000 characters per artifact and receives a SHA-256 digest. Use `/artifacts` to list task artifacts and `/artifactget` to retrieve one. Artifacts are stored as DRAFT and do not complete or approve a task. Agent execution stores successful text automatically as a DRAFT artifact. This is separate from the owner-invoked GitHub file writer.

## GitHub Draft Writer

The optional GitHub integration creates a new branch from main, writes one new file, and opens a draft Pull Request. It never merges or deploys. Workspace path allowlist:
- PRB: `workspaces/prb/`
- NARA: `workspaces/nara/`
- HQ: `artifacts/`

Allowed file extensions are md, txt, json, and csv. Content is limited to 6,000 characters. Existing files are not overwritten because the Contents API write omits an existing-file SHA and fails on conflicts.

To enable it, add a fine-grained GitHub token as the GitHub Actions repository secret `GITHUB_TOKEN`, scoped only to this repository with Contents: Read and write and Pull requests: Read and write. Do not send the token through Telegram or commit it. The deploy workflow transfers it to the Worker as a secret only when configured. Without it, `/ghstatus` reports not configured and `/ghdraft` makes no GitHub changes.

A successful draft PR is not approved work. The Owner must review and merge it manually. Paid AI execution remains independent and disabled by default.


## AI Worker orchestration and Cloudflare Workers AI

`/work`, `/workprb`, and `/worknara` create a task, route it to the matching specialist, and attempt execution in one workflow. Execution remains OFF unless an explicit provider mode is configured. `/workstatus` reports readiness without running inference.

An optional native Cloudflare Workers AI binding (`env.AI`) is configured in Wrangler. Select `AI_PROVIDER=cloudflare-workers-ai`, set `AI_EXECUTION_MODE=cloudflare_free`, and set `AI_MODEL` to a model currently available to the account. The adapter deliberately has no implicit model default, so the Owner must select and confirm the model before execution. This mode is intentionally not enabled by deployment. The `cloudflare_free` value is only a local opt-in label, not an enforced Cloudflare free tier or a guarantee of zero cost. Check the current account plan, model availability, included quota, and overage terms against Cloudflare's official documentation before enabling. Do not activate until the Owner confirms the billing exposure.

## Specialist memory ledger

Migration `0010_agent_memory.sql` creates owner-scoped, workspace-scoped agent memory and an audit-event table. The Telegram commands are:
- `/remember <scope> <judul | informasi>`: explicitly store a durable note for hq, prb, nara, research, or engineering.
- `/memories <scope>`: list active notes for that scope.
- `/forgetmemory <id>`: archive an active note without erasing its audit trail.

At execution time, only active memory owned by the requesting Telegram owner and relevant to the task's workspace/specialist, plus HQ orchestrator memory, is injected into the agent context. Retrieval is bounded to 12 records and 6,000 characters. Credentials and sensitive personal data must not be stored.

## Agent output persistence

Every successful model execution stores the returned text as a DRAFT artifact with a SHA-256 digest and `created_by=AGENT`. It remains linked to the task and does not approve or complete the task. The Telegram response includes the artifact short ID.

## Engine status semantics

`/workstatus` reports four separate facts: selected provider, local execution mode, whether required credentials/bindings and model are present, and whether the local cost gate permits execution. `ARMED` means only that local configuration gates are satisfied; it is not a guarantee of provider availability, free usage, or successful inference. Cloudflare's `cloudflare_free` mode is a local owner opt-in label and must never be represented as an enforced provider billing tier.

## Current execution boundary

The LLM adapter currently receives task instructions and owner-scoped memory and returns text. It does not yet receive arbitrary GitHub, filesystem, browser, or deployment tools. The existing `/ghdraft` path is a separate Owner-invoked capability and creates a draft PR only. Tool execution will be introduced through an allowlisted registry with input validation, audit records, idempotency controls, and explicit approval gates before any external or production-impacting action.

## Read-only Tool Registry

Migration `0011_agent_tool_runs.sql` adds an audit ledger for tool invocations. The initial registry deliberately exposes only bounded read operations:
- `github.read_file`: reads a regular file from the task workspace's allowlisted path prefix on the repository's `main` branch; allowed extensions are md, txt, json and csv; response is capped at 8,000 characters.
- `task.list_artifacts`: lists artifacts attached to the task.
- `task.read_artifact`: reads one artifact attached to that task, capped at 3,500 characters.

The owner invokes these tools with `/toolread <task-id> <tool-name | input>`. Every call is scoped to a task owned by the Telegram caller and recorded in `agent_tool_runs` and `task_events`. Use `/toolruns <task-id>` to inspect recent invocation outcomes. Unknown tools are blocked. No write, merge, deploy, publication, customer messaging, billing or destructive action is exposed through this registry.

This is the first safe tool-registry layer, not yet autonomous model tool-calling. The current model adapter still returns text and does not execute model-originated tool calls. Autonomous tool selection and multi-step tool loops remain future implementation work and must preserve the same allowlists and approval gates.

## Parent-child task orchestration

Migration `0012_task_dependencies.sql` records owner-scoped task dependencies. The Owner can create a child task under a parent with `/subtask <parent-id> <instruction>`, dispatch it independently, and inspect progress with `/subtasks <parent-id>`. Parent approval is blocked while any child remains outside `COMPLETED`. Child tasks inherit the parent's workspace and remain independently assigned/reviewed. This is explicit owner-directed decomposition; automatic model-generated delegation is not enabled yet.

## QC integrity and owner operations report

The deterministic QC baseline verifies that a successful non-empty execution exists, acceptance criteria are recorded, and every stored task artifact's SHA-256 digest matches its content. A digest mismatch blocks review. A clean digest is only an integrity check, not proof that the deliverable satisfies the semantic acceptance criteria; the outcome remains `NEEDS_OWNER_REVIEW` until the Owner inspects it. `/approve` additionally requires that the latest QC review references the latest successful run, preventing an old review from approving a newer revision or retry output.

`/hqreport` provides an owner-scoped operational snapshot: task counts by workspace/status, execution run counts, and the five most recently updated tasks. It does not expose other Telegram owners' tasks.

## Revision lifecycle

Migration `0013_task_revision_requests.sql` stores each Owner-requested revision as a numbered record with its reason and the preceding execution run. `/reject <task-id> <reason>` creates a new revision request and moves the task to `REVISION`. The next successful execution closes open revision records as `RESOLVED` and returns the task to `WAITING_INPUT` for a fresh Owner review. Use `/revisions <task-id>` to inspect the last ten revision requests. Revision history is retained rather than overwritten.

## Bounded execution retry

Migration `0014_task_retry_attempts.sql` stores Owner-requested retry attempts, their preceding run, timestamps and outcomes. `/retry <task-id>` is available only for tasks in `FAILED` or `REVISION` with an assigned specialist. It permits at most three explicit attempts per task and calls the existing bounded executor; it never loops automatically. If provider configuration or cost policy blocks execution before a run starts, the attempt is recorded as `BLOCKED` and the task is restored to its prior `FAILED` or `REVISION` state. A prior run is never mistaken for the result of the new attempt. Use `/retrylog <task-id>` to inspect the history. After three attempts, the task must be diagnosed and escalated to the Owner; no hidden retry or additional spend occurs.
