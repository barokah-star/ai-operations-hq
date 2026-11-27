# PRB Admin Cloud API (Phase 1)

This Worker API adds a separate D1-backed recordkeeping surface without modifying HQ task tables.

## Endpoints

All endpoints require `Authorization: Bearer <PRB_ADMIN_API_KEY>`.

- `GET /api/prb/bootstrap`: load settings and up to 10,000 income/cash records.
- `POST /api/prb/income`: create one barber revenue record.
- `POST /api/prb/cash`: create one cash-in/out record.
- `POST /api/prb/settings`: save one JSON setting.
- `DELETE /api/prb/income/:id`: delete an income record.
- `DELETE /api/prb/cash/:id`: delete a cash record.

Branch indexes are 0, 1, 2. Income rows store the price snapshot used when they were created.

## Required Worker secrets / variables

- `PRB_ADMIN_API_KEY`: long random secret, set with `wrangler secret put PRB_ADMIN_API_KEY`. Never commit it or put it in the browser source.
- `PRB_ADMIN_ALLOWED_ORIGINS`: comma-separated exact origins allowed to call the API from a separate Pages website, for example the final Pages hostname. Keep unset until the final hostname is known. Same-origin calls do not need CORS.

The API uses a single shared bearer key in this phase. It is not per-employee authentication or role-based access. Do not distribute it to staff until individual accounts and roles are implemented. The current UI is still localStorage-based and is not yet connected to this API.

## Apply migration

The deployment workflow applies D1 migrations automatically only on pushes to `main`. This branch/PR does not apply migrations or deploy anything. Review and merge approval are required before production deployment.

## Not included yet

- Frontend API integration and sign-in UI.
- Per-employee accounts/roles and audit attribution.
- QRIS image object storage (use R2 in a later phase; do not put large images in D1).
- Automated backups and restore drill.
- Rate limiting and CSRF protection for cookie-based sessions.
