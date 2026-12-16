# OpenAI Provider Activation Plan (Owner approval required)

## Current state

- Provider adapter: OpenAI Responses API is implemented in the existing Cloudflare Worker.
- Approved starter model: `gpt-6-luna`.
- Endpoint: `https://api.openai.com/v1/responses`.
- Execution mode remains OFF unless `AI_EXECUTION_MODE=paid` is explicitly configured.
- No API key has been added, no OpenAI request has been sent, and no paid service has been activated by this change.
- The D1 `cost_policy` row must have `paid_execution_enabled=1` and a positive `monthly_budget_usd` before paid execution can pass the application gate.

## Owner's proposed ceiling

Owner selected a monthly planning ceiling of Rp500,000. For initial configuration only, using a planning conversion of Rp16,000/USD, this is approximately USD 31.25. Recheck the exchange rate and choose the actual USD cap in the OpenAI Platform before activation.

This is an application planning ceiling, not an active billing limit.

## Provider configuration after explicit approval

Configure these GitHub Actions repository secrets only after Owner approves activation:

- `AI_API_KEY`: OpenAI project API key
- `AI_PROVIDER`: `openai`
- `AI_MODEL`: `gpt-6-luna`
- `AI_API_MODE`: `responses`
- `AI_API_URL`: `https://api.openai.com/v1/responses`
- `AI_EXECUTION_MODE`: `paid`

Never paste the API key into Telegram, GitHub issues, source files, or this chat. Keep it in GitHub Actions secrets / Cloudflare Worker secret storage.

## Required OpenAI Platform spend controls

Before enabling the Worker:

1. Create a dedicated OpenAI project for AI Operations HQ.
2. Create a project API key with the narrowest practical permissions.
3. Set a monthly project hard spend limit no higher than the approved USD equivalent of Rp500,000.
4. Add spend alerts below the hard limit (for example 50%, 75%, and 90%).
5. Check project usage and billing before enabling Worker execution.

OpenAI documents that spend alerts only notify, while hard limits block further requests after the threshold. Enforcement is not instantaneous, so a small overrun is possible. The provider-side hard limit is therefore an additional safety layer, not a mathematically exact rupiah cap.

Official docs:
- API keys: https://developers.openai.com/api/docs/guides/api-keys
- Spend limits: https://developers.openai.com/api/docs/guides/spend-limits
- Pricing: https://developers.openai.com/api/docs/pricing

## Application cost controls

- Paid execution is blocked unless the D1 cost policy is explicitly enabled and has a positive monthly budget.
- Only OpenAI, `gpt-6-luna`, the Responses API, and the exact official endpoint are accepted in the initial paid path.
- The Worker estimates a request reserve before calling OpenAI and blocks requests projected to exceed the configured monthly D1 budget.
- After a successful request, token usage is stored and cost is estimated using the published standard token rates: USD 0.10 / 1M input tokens and USD 0.50 / 1M output tokens.
- The preflight estimate is conservative but approximate. Concurrent requests can race, and the provider-side hard spend limit remains necessary.
- No automatic paid fallback to another model or provider is allowed.
- Image/video generation is not included in this API budget and requires a separate decision and budget.

## Activation checklist

- [ ] Owner explicitly approves activating paid API execution.
- [ ] OpenAI project and API key created.
- [ ] OpenAI project hard spend limit and alerts configured.
- [ ] GitHub Actions secrets configured.
- [ ] D1 cost policy updated to the approved USD budget.
- [ ] Deploy and verify `/provider`, `/budget`, and `/cost`.
- [ ] Run one low-risk test task and verify recorded token usage and estimated cost.
- [ ] Only then increase production task volume.
