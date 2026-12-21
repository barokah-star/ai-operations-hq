# Finance & Cost Controller Specification

## Purpose

This module extends the existing Cost Controller introduced in migration 0004. The existing `provider_usage` and `cost_policy` tables remain canonical for AI usage estimates and the paid-execution safety gate.

## Existing baseline retained

- Paid execution defaults to OFF.
- The global monthly provider budget defaults to USD 0.
- OpenAI execution is blocked unless the existing policy and positive budget explicitly allow it.
- Unknown/unpriced provider usage blocks additional paid execution through the existing preflight.
- Existing `/cost` and `/budget` commands remain unchanged in this foundation.

## New finance records

- `finance_budgets`: Owner-proposed monthly budgets per HQ, PRB, or NARA workspace. Budgets are scoped by workspace, provider, or category. New budgets are PROPOSED; activation requires Owner approval metadata. Amounts use integer minor units and explicit ISO-style three-letter currency codes.
- `finance_expenses`: manually recorded expenses, provider invoice expenses, or adjustments. New records are PENDING_REVIEW. They never initiate payment. Expense facts are immutable; corrections use a separate ADJUSTMENT record.
- `finance_provider_reconciliations`: Owner-entered actual cost linked to one existing `provider_usage` row. Reconciliation is not a provider API integration and requires Owner approval.
- `finance_shared_allocations`: explicit manual allocations from an approved HQ expense to PRB or NARA. The system does not infer allocation percentages or split shared infrastructure automatically. Pending plus approved allocations cannot exceed the source expense.
- `finance_events`: append-only audit trail for finance lifecycle events.

## Accounting and isolation rules

1. Every record belongs to exactly one canonical workspace: HQ, PRB, or NARA.
2. Project-linked expenses must reference a project in the same workspace.
3. Provider reconciliation must match the provider, model, workspace, and usage record it reconciles.
4. Currency is explicit. No implicit USD/IDR conversion is performed.
5. Amounts are stored as integer minor units, not floating-point money.
6. HQ is shared infrastructure. Its expenses remain HQ expenses until the Owner explicitly proposes allocations.
7. Shared allocations can only originate from an approved HQ expense, target PRB or NARA, use the same currency, and stay within the source amount.
8. No default split ratio is seeded or inferred.
9. Budget terms and expense facts cannot be silently rewritten. Use a new proposal or adjustment record.
10. Finance events are append-only.

## Explicitly out of scope

- No payment, transfer, refund, subscription purchase, or card action.
- No automatic provider billing lookup, external billing connector, or webhook.
- No automatic cost conversion or inferred shared-cost allocation.
- No changes to provider execution mode, credentials, secrets, or paid-execution policy.
- No budget activation, expense approval, or shared allocation is performed by migration.
- No production D1 migration, Worker deployment, or production data movement.
