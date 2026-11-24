# AI Operations HQ Telegram Gateway (Prototype)

This Cloudflare Worker is the initial Telegram gateway for AI Operations HQ.

## Features
- GET / health endpoint
- POST /telegram Telegram webhook endpoint
- Webhook secret validation
- Commands: /start, /help, /status, /task, /prb, /nara, /report, /cancel
- Optional owner-only restriction via OWNER_CHAT_ID

## Secrets
Set these in Cloudflare Worker Settings > Variables and Secrets:
- BOT_TOKEN (Secret)
- WEBHOOK_SECRET (Secret)
- OWNER_CHAT_ID (optional; plain text variable)

Do not commit bot tokens or webhook secrets.

## Important
This is a gateway prototype. It does not persist tasks, run AI agents, or connect to storage yet.
