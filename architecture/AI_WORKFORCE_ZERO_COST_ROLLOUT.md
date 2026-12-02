# AI Workforce: Zero-Cost-First Rollout

## Owner budget decision

The planning ceiling is IDR 100,000 per month. This is a maximum budget proposal, not permission to spend and not an activated provider budget. Paid execution remains disabled and the database cost policy remains at USD 0 until the Owner explicitly approves activation.

No API key, paid plan, billing setting, or Cloudflare inference mode may be enabled as part of this rollout without separate Owner approval.

## Shared-engine architecture

Use one shared inference gateway for the whole organization. Agents are role configurations, not separately purchased AI subscriptions.

- HQ Orchestrator: intake, routing, task decomposition, and status summaries.
- PRB Operations: barber-shop operations, marketing, inventory, and business administration.
- Nara Creative: story development, scripts, creative briefs, and production planning.
- Research Analyst: source-based research and structured comparisons.
- Platform Engineer: repository, architecture, and implementation tasks.
- QA Reviewer: acceptance-criteria review and defect reporting.

Each agent receives a bounded role prompt, workspace context, relevant owner-approved memory, and only the tools allowed for its role. One model can serve multiple roles sequentially through a queue. Parallel execution is optional and must respect provider rate limits.

## Rollout stages

### Stage 0: No-inference foundation

- Keep provider execution OFF.
- Finish task lifecycle, D1 migration validation, audit logs, owner approval, artifact integrity, retry limits, and operational reporting.
- Exercise the workflow using deterministic tests and manually supplied draft artifacts.

### Stage 1: Free-tier qualification

Before selecting a provider, verify from its current official documentation:
- API access is actually free for the intended account and region.
- The exact model is available through API, not merely through a free chat website.
- Monthly/daily quotas, RPM/TPM limits, and expiration rules.
- Data retention and training terms suitable for the intended content.
- Whether billing details or a payment method are required.
- What happens when free quota is exhausted.

A provider is not classified as free until these checks are recorded. Do not infer API entitlement from a consumer chat subscription.

### Stage 2: Controlled free pilot

- Enable one provider and one model only after Owner approval.
- Start with one task at a time and a small output-token cap.
- Run low-risk tasks first: summaries, outlines, draft captions, and internal research notes.
- Keep publication, customer messaging, repository writes, deployments, purchases, and destructive actions Owner-gated.
- Record model, usage, latency, failures, and whether usage is priced or unpriced.
- Stop the pilot if quota, billing exposure, or data terms are unclear.

### Stage 3: Optional paid pilot

If the free tier cannot support the workload, the Owner may separately authorize a paid pilot. The maximum planning ceiling is IDR 100,000 for a calendar month. Before activation, convert that ceiling to USD using a recorded exchange rate, configure a hard monthly cap, establish model-specific pricing, and verify that the provider supports usage limits. A budget value in this application alone is not a provider-side spending cap.

If usage cannot be priced reliably, paid execution stays blocked. Never treat NULL/unpriced usage as zero cost.

## Budget controls

- Current paid execution policy: OFF.
- Current configured monthly budget: USD 0.
- Planning ceiling: IDR 100,000/month, not yet activated.
- No automatic top-ups, subscription purchases, or billing changes.
- No background inference or automatic retry loops.
- A successful task run does not imply Owner approval.
- Owner must approve any transition from free pilot to paid execution.

## Acceptance criteria for the first workforce pilot

1. One shared engine serves at least two different agent roles with clearly different prompts.
2. Each run is linked to its task, agent, provider, model, workspace, and audit record.
3. The model cannot access tools outside its allowlist.
4. Output is stored as a DRAFT artifact and is never auto-published.
5. QC verifies integrity and required criteria; semantic approval remains with the Owner.
6. A blocked provider or exhausted quota does not silently trigger a paid fallback.
7. No provider call occurs while execution mode is disabled.
