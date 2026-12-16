# Free AI Provider Setup (Groq)

This setup is intentionally limited to Groq's Free plan and the approved model `openai/gpt-oss-20b`. Do not add a payment method or upgrade the Groq organization to the Developer tier for this setup.

## Why this provider

- The Worker currently allowlists only `groq-compatible`.
- The only model allowed by the free-mode guard is `openai/gpt-oss-20b`.
- The only accepted endpoint is `https://api.groq.com/openai/v1/chat/completions`.
- The adapter uses Groq Chat Completions with `max_completion_tokens`.
- AI Manager plans use Groq Structured Outputs with strict JSON Schema. No `reasoning_format` field is sent.

Groq's Free plan has account-level request and token limits. Limits can change and should be checked in the Groq Console. A 429 response means a rate or quota limit was reached. Do not upgrade tiers to bypass it unless the Owner separately approves paid usage.

## GitHub Actions repository secrets

Open the repository's Settings → Secrets and variables → Actions → New repository secret. Add these values:

| Secret | Value |
|---|---|
| `AI_API_KEY` | API key generated in Groq Console while the organization remains on Free plan |
| `AI_MODEL` | `openai/gpt-oss-20b` |
| `AI_PROVIDER` | `groq-compatible` |
| `AI_API_MODE` | `chat_completions` |
| `AI_API_URL` | `https://api.groq.com/openai/v1/chat/completions` |
| `AI_EXECUTION_MODE` | `free` |
| `OWNER_USER_ID` | Numeric Telegram user ID returned by the bot's `/myid` command |

Never paste an API key or bot token into Telegram, GitHub issues, commits, or ChatGPT conversations. Enter secrets directly in GitHub repository settings.

The deployment workflow uploads the AI secrets to the Cloudflare Worker only when both `AI_API_KEY` and `AI_MODEL` are present. It keeps paid execution disabled unless a separate, explicit paid policy is enabled in the database.

## Activate and verify

1. Confirm the Groq organization is still on Free plan. Do not add billing details or select Developer tier.
2. Add the secrets listed above directly in GitHub Actions settings.
3. Run the repository workflow by pushing a normal Worker change or using Actions → Deploy AI Operations HQ Worker → Run workflow.
4. In the private Telegram bot, run `/provider`. It should show the selected provider and model without exposing the key.
5. Run `/status` and confirm the bot is online.
6. Create a low-risk test task with `/task`, then `/dispatch <id>`, then `/execute <id>`.
7. Test orchestration with a separate low-risk task using `/orchestrate <id>`. Review the generated plan before dispatching any sub-task.

## Safety and billing notes

- The Worker validates the provider, model, HTTPS host, exact endpoint path, and API mode before free execution.
- The Worker does not know the billing tier of the Groq account behind the API key. Account tier must be checked in Groq Console by the Owner.
- If the Groq organization is upgraded to Developer tier, API calls may incur usage charges. Do not do this as part of the free-first setup.
- A free-tier rate limit or unavailable model must stop execution. Do not switch automatically to a paid provider or paid model.
- All generated work remains subject to Owner review. No publication, payment, purchase, or external action is automatic.

## Dashboard Owner identity

The `/myid` command returns the Telegram numeric ID. Save that number as the `OWNER_USER_ID` repository secret. The deployment workflow then syncs it to the Worker, enabling the dashboard's Telegram Mini App owner check.
