# Agent Runtime End-to-End Test Harness

## Purpose
Exercise the existing task runtime lifecycle without enabling a production provider, storing a real API key, or making external network requests.

## Covered lifecycle
1. Owner dispatches a created task to an active Agent.
2. The runtime executes the task through a mocked Groq-compatible provider response.
3. The task is stored as `WAITING_INPUT`, and the provider usage record is written.
4. Deterministic QC records `NEEDS_OWNER_REVIEW`; it does not auto-certify semantic quality.
5. Explicit Owner approval changes the task to `COMPLETED`.

## Provider and database boundaries
- The provider response is mocked in Node tests. No Groq, OpenAI, or other provider endpoint is contacted.
- The database is an in-memory D1-compatible test double. No production D1 database is accessed.
- The API key in the test is a nonfunctional placeholder.
- A separate negative-path test proves that an unconfigured provider blocks before database access or network calls.
- The tests do not enable production AI execution, modify Worker secrets, or change the $0 paid-execution policy.

## What this proves
The existing dispatch, execution, usage recording, QC review, and Owner approval functions can complete their expected state transitions when supplied with a valid mocked provider response.

## What this does not prove
- Live Telegram delivery or production webhook behavior.
- Real provider availability, quota, latency, model quality, or pricing.
- Real D1 concurrency and transaction behavior.
- Automatic tool calling or autonomous Agent actions. Runtime tool registry remains a permission catalog/resolver and is not attached to provider requests.
- Automatic semantic QC or unattended approval.

## Acceptance
- Mocked lifecycle reaches `COMPLETED` only after explicit Owner approval.
- Provider invocation count is exactly one in the mocked success path.
- Unconfigured provider causes zero database and network access.
- Existing Worker security, migration, and Dashboard tests remain enabled in CI.
