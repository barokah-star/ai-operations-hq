# AI Employee Operating Model — PRB × Nara Quiet

Status: Operating design baseline  
Owner: Founder / Owner  
Target: Rp15,000,000 additional realized monthly income  
Operating principle: revenue and verified work first; visual office and agent count second.

## 1. Strategic direction

PRB AI Company and Nara Quiet Studio will operate in parallel on one shared AI Operations HQ.

- PRB is the near-term cashflow and business-improvement lane.
- Nara Quiet is the content/IP and scalable-media lane.
- Shared infrastructure handles task intake, routing, execution records, quality checks, approvals, reporting, and cost controls.
- Each workspace keeps separate goals, work queues, performance metrics, and revenue attribution.

The Rp15 million target is a combined target for additional realized monthly income. Do not count views, leads, gross merchandise value, projected affiliate commissions, or unpaid invoices as realized income. Track each separately.

No arbitrary revenue split is assigned before baseline measurement and channel experiments.

## 2. Organization

### Owner

The human Owner retains final authority over:
- strategy, priorities, and monthly targets;
- budgets, provider credentials, and permissions;
- public publishing and external communication;
- customer-facing commitments, refunds, purchases, and contracts;
- production deployment, destructive changes, and access changes;
- acceptance of deliverables and financial reporting.

### AI CEO / Orchestrator

Accountable for translating Owner goals into bounded tasks, selecting the appropriate agent, checking dependencies, monitoring deadlines, escalating blockers, consolidating outputs, and preparing the daily/weekly report.

The Orchestrator cannot approve its own high-impact actions.

### Shared service roles

| Role | Main responsibility | Initial measurable output |
|---|---|---|
| Research Analyst | Market, audience, competitor, and topic research | Sourced research brief with date and confidence |
| Business Analyst | Convert research into experiments and business cases | Prioritized experiment with cost, expected outcome, and stop rule |
| Operations Coordinator | Maintain task queue, SOPs, deadlines, and handoffs | Current task board and overdue/blocker report |
| Finance Analyst | Track incremental revenue, expenses, margin, and cash collection | Reconciled weekly income ledger |
| Quality Controller | Check factuality, completeness, brand rules, and acceptance criteria | Pass / revise / block review with evidence |
| AI Engineer | Maintain agent tools, workflows, integrations, and tests | Tested change, rollback note, and deployment evidence |

### PRB workspace roles

| Role | Responsibility | Primary KPI |
|---|---|---|
| Growth & Marketing Agent | Content calendar, local campaigns, offer tests | Qualified inquiries and attributable bookings |
| Customer Insight Agent | Categorize feedback and demand patterns without exposing unnecessary personal data | Actionable customer insights |
| Product & Affiliate Agent | Product research, listing drafts, affiliate content drafts | Verified commission and contribution margin |
| Shop Operations Agent | SOPs, service consistency, capacity and operational improvement | Process adherence and measurable time/cost savings |

### Nara Quiet workspace roles

| Role | Responsibility | Primary KPI |
|---|---|---|
| Creative Director Agent | Maintain IP bible, editorial direction, story quality | Approved concepts and series consistency |
| Story & Script Agent | Research, outline, write scripts and hooks | Script acceptance rate and production readiness |
| Visual Production Agent | Prepare prompts, shot lists, asset continuity notes, edit plans | Approved assets and finished-video throughput |
| Distribution Analyst Agent | Packaging, titles, thumbnails, schedule, performance review | Retention, returning viewers, and monetization progress |

Roles are logical responsibilities, not a requirement to run one separate model per role. A single configured agent may cover multiple roles when context and permissions are isolated. Split roles only when workload, quality, or security requires it.

## 3. Standard work lifecycle

Every task follows this lifecycle:

1. Intake: Owner or authorized workflow submits a task with workspace, objective, deadline, and constraints.
2. Clarify: Orchestrator checks whether the task has enough information. Ask one focused question if a missing fact blocks execution.
3. Plan: Orchestrator creates subtasks, dependencies, acceptance criteria, and estimated effort.
4. Assign: Task is routed to an eligible agent with the minimum required tool access.
5. Execute: Agent produces a draft or structured result. Long tasks report checkpoints.
6. Quality control: Independent QC checks the acceptance criteria and evidence.
7. Owner approval: Required for external, financial, public, sensitive, destructive, or permission-changing actions.
8. Deliver: Approved output is handed over with evidence, status, and next action.
9. Measure: Record outcome, time, cost, income attribution, and lessons.

Task states should be explicit: CREATED, PLANNED, ASSIGNED, RUNNING, BLOCKED, NEEDS_REVIEW, NEEDS_OWNER_APPROVAL, COMPLETED, REJECTED, FAILED, CANCELLED.

A task is not COMPLETED merely because an agent generated text. It is complete only when its acceptance criteria and delivery evidence are satisfied.

## 4. Revenue operating system

### PRB experiments

Start with experiments that can be measured using existing shop operations and low/no incremental spend:
- local content and offer tests intended to increase haircut inquiries and visits;
- repeat-visit and referral ideas;
- service/menu presentation and customer communication improvements;
- affiliate/product content only after product, platform rules, and commission attribution are checked.

For each experiment, record baseline, audience, hypothesis, action, duration, cost cap, attribution method, result, and continue/stop decision.

### Nara Quiet experiments

Start with a repeatable content pipeline:
- topic and audience research;
- series concept and IP continuity;
- script and hook;
- storyboard and visual asset plan;
- video assembly and quality review;
- title/thumbnail/description and publishing package;
- post-publication retention and audience analysis.

Do not assume platform monetization eligibility or revenue. Track eligibility requirements separately from actual payouts. Keep production cost per finished video visible.

### Revenue definitions

- Realized incremental revenue: money actually received that can reasonably be attributed to the experiment, excluding the pre-existing baseline.
- Incremental gross profit: realized incremental revenue minus directly attributable variable costs.
- Net contribution: incremental gross profit minus attributable operating and production costs.
- Pipeline: leads, bookings, views, clicks, and expected commissions. Report separately; never add pipeline to realized income.

Monthly scorecard:
- PRB realized incremental revenue and contribution;
- Nara Quiet realized revenue and contribution;
- total combined realized incremental income;
- direct costs and net contribution;
- pipeline indicators, clearly separated;
- experiments continued, changed, or stopped.

## 5. Initial operating cadence

### Daily
- Morning: Orchestrator prepares top priorities, dependencies, and today's deliverables.
- During work: agents execute bounded tasks and log blockers.
- End of day: report completed work, evidence, pending approvals, failures, and next actions.

### Weekly
- Review revenue and cost ledger for both workspaces.
- Review experiment results against baseline.
- Review quality failures, rework, and overdue tasks.
- Select no more than a few high-value experiments for the next week.
- Owner approves priorities and any consequential actions.

### Monthly
- Close the income ledger and reconcile receipts.
- Compare actual net contribution with the Rp15 million target.
- Retire low-performing workflows and reallocate effort based on evidence.

## 6. Permissions and safety

Default permission levels:
- READ: research and inspect approved workspace information.
- DRAFT: create drafts, analyses, scripts, plans, and proposed code changes.
- EXECUTE_INTERNAL: run reversible internal workflows and update approved task records.
- EXTERNAL_ACTION: publish, send, purchase, commit, deploy, or otherwise affect external systems. Requires explicit Owner approval for each defined action.

Never expose Telegram bot tokens, webhook secrets, provider keys, GitHub tokens, or customer data in prompts, browser assets, logs, or deliverables.

No paid API, model, subscription, hosting, storage, or fallback is enabled without separate explicit Owner approval. If a free quota is unavailable or exhausted, pause and report; do not silently switch to paid.

Agents must identify uncertainty, cite sources for factual research, and never fabricate completed actions, metrics, receipts, or platform eligibility.

## 7. Technical implementation on existing infrastructure

Preserve the current system of record:
- Cloudflare Worker: task routing and server-side policy;
- Cloudflare D1: tasks, agents, runs, events, approvals, artifacts, and cost records;
- Telegram HQ Bot: existing Owner command and notification surface;
- AI Virtual Office: mobile-first dashboard on the Owner's phone;
- GitHub: versioned code, SOPs, and reviewable drafts.

Do not create a second task manager, agent registry, approval ledger, or database.

The implementation sequence is:
1. Stabilize and verify the current Worker safety tests and deployment pipeline.
2. Confirm the authenticated dashboard API and Mini App Owner identity configuration.
3. Define and seed agent profiles, role scopes, tool permissions, and workspace ownership in the existing registry/schema.
4. Add task templates, acceptance criteria, and per-role instructions.
5. Connect one verified free-tier model only after checking current model availability, quotas, region, and data-use terms.
6. Test one complete internal task from Telegram/dashboard through assignment, execution, QC, and delivery.
7. Add the PRB and Nara Quiet revenue ledgers and weekly scorecard.
8. Run controlled business experiments; expand automation only after quality and economics are demonstrated.

## 8. First 30-day implementation plan

### Week 1 — Foundation and baseline
- Verify existing deployment and current tests; do not assume a failed or pending pipeline is live.
- Reconcile current agent registry and task schema.
- Record PRB revenue/visit baseline from available records.
- Record Nara Quiet channel baseline: publishing cadence, views, retention, subscribers, eligibility, and actual receipts if any.
- Finalize role cards, permission scopes, and task acceptance templates.

### Week 2 — Core employee workflow
- Configure the Orchestrator and shared Research, Business Analysis, Operations, Finance, and QC responsibilities.
- Configure the first PRB and Nara Quiet specialist workflows.
- Test task assignment, run logs, failure reporting, and approval gates using non-sensitive tasks.
- Do not activate external publishing or spending.

### Week 3 — Parallel revenue experiments
- PRB: run one low-cost customer-growth experiment and one product/affiliate validation experiment if platform terms and attribution are clear.
- Nara Quiet: run a small, repeatable content batch using the established production workflow.
- Record costs, outputs, response metrics, and blockers.

### Week 4 — Review and optimize
- Compare experiments to baseline.
- Calculate realized incremental income and contribution, not just views or leads.
- Stop weak experiments, improve promising ones, and set the next monthly target.
- Expand agent autonomy only where the workflow has passed repeated QC.

## 9. Definition of operational success

The AI employee system is operational when:
- Owner can assign work from Telegram or the mobile dashboard;
- the same task and run history are visible in the existing system;
- agents execute only within assigned scope;
- outputs are reviewed against acceptance criteria;
- high-impact actions wait for Owner approval;
- failures, quota limits, and blockers are reported honestly;
- PRB and Nara Quiet have separate measurable work queues and scorecards;
- actual incremental income and costs can be reconciled;
- no paid service is used without explicit approval.

The Rp15 million monthly target is a business outcome to pursue and measure, not a guaranteed result or a reason to bypass cost, quality, or approval controls.
