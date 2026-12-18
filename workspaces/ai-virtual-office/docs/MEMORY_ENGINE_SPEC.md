# Memory Engine Foundation

## Purpose
Provide durable, traceable memory for AI Operations HQ while keeping PRB and Nara Quiet knowledge separated. This is a storage and governance foundation, not an active retrieval or auto-learning system.

## Data model
- `memory_records`: record identity, workspace, access scope, category, lifecycle, importance, retention, and review metadata.
- `memory_versions`: immutable content snapshots with version number, provenance, confidence, and optional links to a task or agent.
- `memory_events`: append-only audit trail for proposals, approvals, retrieval/search activity, archival, and expiry.

## Workspace and access boundaries
- `PRB + WORKSPACE_ONLY`: only PRB-authorized runtime contexts may retrieve it.
- `NARA + WORKSPACE_ONLY`: only Nara Quiet-authorized runtime contexts may retrieve it.
- `HQ + HQ_SHARED`: reserved for cross-workspace operating policies and system rules, not company-specific customer, financial, creative, or project details.
- `OWNER_ONLY`: private Owner memory. It is not available to agents.
- Workspace and access scope are immutable after creation. A record cannot be moved from PRB to NARA or vice versa.

The schema enforces valid scope combinations. Runtime retrieval must additionally enforce the caller's authorized workspace and scope on every query. Never rely on client-provided workspace claims.

## Approval and lifecycle
1. New memory is proposed with status `PROPOSED`.
2. Agent-generated memory must include provenance and confidence, then wait for Owner review.
3. Only approved records may become `ACTIVE`.
4. A correction creates a new version. The previous active version becomes `SUPERSEDED`; history is retained.
5. Incorrect records are `REJECTED`; stale records may be `ARCHIVED` or expire under their retention policy.
6. Memory events record who proposed, approved, searched, or accessed a record.

No automatic memory writes, silent profile updates, or self-approval are permitted.

## Data minimization
- Do not store passwords, API keys, authentication tokens, or payment credentials.
- Avoid sensitive personal data and unnecessary customer identifiers.
- Store concise facts with source references rather than copying entire conversations.
- Use `OWNER_ONLY` for private Owner notes; agents must not retrieve this scope.

## Not included in this phase
- Embeddings, vector database, semantic search, and FTS.
- Runtime memory retrieval/injection into prompts.
- Automated memory extraction or auto-approval.
- Provider/API calls, paid services, dashboard changes, or production deployment.

These are later capabilities. Before enabling retrieval, add and test server-side authorization, workspace isolation, purpose limitation, output minimization, and owner-visible audit history.

## Acceptance criteria
- PRB and NARA scopes cannot be cross-assigned.
- HQ-shared scope is restricted to HQ records.
- New records default to proposed and do not become active automatically.
- Version content and event history cannot be edited or deleted.
- A record can have at most one active version.
- Provenance links are optional but referentially valid when supplied.
- No real user or business memories are seeded by this migration.
