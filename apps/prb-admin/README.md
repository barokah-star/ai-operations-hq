# PRB Admin Cloud Recordkeeping

Mobile-friendly internal recordkeeping UI served by the existing Cloudflare Worker at `/admin/`.

## Current behavior
- Login uses an HttpOnly, Secure, SameSite=Strict session cookie. Session duration: 8 hours.
- Income, cash entries, branch prices, and barber lists are read/written through the same-origin `/api/prb/*` API and stored in Cloudflare D1.
- Income totals are recomputed and validated by the API.
- History deletion is performed against D1.
- JSON export downloads the currently loaded cloud records.
- No browser localStorage is used for business records.
- QRIS image upload is intentionally not shown yet. Add object storage (e.g. R2) only after explicit configuration and cost review.
- Import/restore, pagination, role-based users, login rate limiting, and audit attribution are not implemented yet.

## Worker configuration required
Set Worker secrets:
- `PRB_ADMIN_PASSWORD`
- `PRB_ADMIN_SESSION_SECRET` (at least 32 characters)

Set Worker variable:
- `PRB_ADMIN_ALLOWED_ORIGINS` to the exact Admin origin, for example `https://your-worker-domain.workers.dev`. Do not include a trailing slash. For custom domains, use the exact origin users will visit.

The D1 migration `0015_prb_recordkeeping.sql` must be applied before production use. The existing deploy workflow applies migrations only on the `main` branch or manual workflow dispatch. This feature branch/PR does not deploy or apply remote migrations.

## Local development
The UI expects the Worker API at the same origin. Use Wrangler dev from `backend/telegram-worker` after configuring local D1 and local secrets/vars. Opening `index.html` directly will not provide a working login/API.
