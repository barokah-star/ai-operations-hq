# PRB Admin Cloud API (Phase 1)

The Worker exposes a D1-backed recordkeeping API. Browser clients authenticate through a short-lived signed session cookie. The shared bearer key has been removed.

## Authentication endpoints

- `POST /api/prb/login`: accepts `{"password":"..."}` and issues an eight-hour session.
- `GET /api/prb/session`: returns whether the current session is authenticated.
- `POST /api/prb/logout`: clears the session cookie.

The cookie is `HttpOnly; Secure; SameSite=Strict; Path=/` and uses the `__Host-` prefix. The signing key never leaves the Worker. Browser fetch calls must use `credentials: "include"`.

## Data endpoints

All data endpoints require a valid session.

- `GET /api/prb/bootstrap`: load settings and up to 10,000 income/cash records.
- `POST /api/prb/income`: create one barber revenue record.
- `POST /api/prb/cash`: create one cash-in/out record.
- `POST /api/prb/settings`: save one allowlisted JSON setting (`prices` or `staff`).
- `DELETE /api/prb/income/:id`: delete an income record.
- `DELETE /api/prb/cash/:id`: delete a cash record.

Branch indexes are 0, 1, 2. Income rows store the price snapshot used when they were created. Server-side validation recalculates totals and restricts hair coloring to Branch 1.

## Worker secrets and variables

Configure these only in the Cloudflare Worker environment, never in Git or browser JavaScript:

- `PRB_ADMIN_PASSWORD`: strong admin password.
- `PRB_ADMIN_SESSION_SECRET`: random secret of at least 32 characters for signing sessions.
- `PRB_ADMIN_ALLOWED_ORIGINS`: exact comma-separated browser origins. Set only after the admin hostname is selected.

The deployment workflow can provision these three values from GitHub Actions repository secrets after deployment, but only when all three are configured. Add them under **Repository Settings → Secrets and variables → Actions**. The allowed origin is stored as a Worker secret too, so it is not exposed in the static configuration.

The API rejects login and state-changing requests from origins not on the allowlist. CORS supports credentialed requests only for those exact origins. A same-site deployment is preferred.

## Security boundaries

This is a single-admin login, not individual employee accounts or role-based access. Do not share the admin password with staff. Session expiry is eight hours. Production use still needs edge rate limiting for login attempts, operational audit attribution, and a tested password reset procedure. Do not put credentials in frontend source code.

## Deployment boundary

The deployment workflow applies D1 migrations and deploys Worker assets on pushes to `main` or manual dispatch. It also provisions PRB secrets after deploy only when all three GitHub repository secrets are present. This branch/PR does not apply remote migrations or deploy anything. Review and merge approval are required before production deployment.

## Not included yet

- Frontend login screen and API integration.
- Per-employee accounts/roles and audit attribution.
- QRIS image object storage (R2, only if a bucket is available and approved).
- Automated backups and restore drill.
- Login rate limiting.
