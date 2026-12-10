# BarokahOS setup

The mobile-first app is at `../index.html`. It uses Supabase Auth and the Supabase JavaScript client.

## Live project status

- Supabase project is active: `dcxgxkijadfzjwlifejp`.
- Live database has six public tables: `branches`, `profiles`, `barbers`, `services`, `transactions`, and `audit_log`. RLS is enabled on all six.
- Applied live migrations: `20261210104934_barokahos_secure_initial_schema` and `20261210105007_barokahos_security_hardening`.
- Security advisor check currently reports no warning-level security findings.
- One starter branch exists: **Pangkas Rambut Barokah**.
- Starter services: Dewasa Rp25.000, Anak-anak Rp20.000, Botak licin Rp30.000, Semir hitam Rp55.000.
- No barber, Auth user, or profile has been created yet.
- The frontend has login, branch-scoped dashboard, Kasir, Pengeluaran, Riwayat, barber setup, and logout. It is not deployed yet.
- The SQL files in `migrations/` are historical drafts and do not yet exactly reproduce the live hardened schema. Do not reapply them to the live project.

## Deploy as a static site

Use Cloudflare Pages with the GitHub repository `barokah-star/ai-operations-hq`:
- Production branch: `main`
- Root directory: `workspaces/prb/barokahos`
- Build command: leave blank
- Build output directory: leave blank or use the root directory default for a no-build static site
- The entry page is `index.html`

After deployment, configure the deployed URL in Supabase Authentication URL Configuration as the Site URL and add it to the Redirect URLs if using email confirmation or recovery links.

## First owner account

1. In Supabase Dashboard, open Authentication → Users → Add user.
2. Create the owner's account with the owner's email and a password. Keep the password private; never send it in chat.
3. Copy the new Auth user's UUID.
4. The owner profile must be inserted into `public.profiles` with `role='owner'`, `branch_id=NULL`, and an appropriate `display_name`. Do not let an untrusted browser create its own owner profile.
5. Then add the branch's barber names and test a transaction before real use.

## Security

- The browser contains only the project URL and publishable key. Never place a Supabase secret/service-role key in frontend code, GitHub, or chat.
- RLS and database policies, not hidden UI controls, enforce data access.
- Staff must be assigned a branch in `profiles.branch_id`; owner profiles have no branch assignment.
- Test staff isolation and owner access with separate accounts before recording real financial data.
- Failed writes must remain visible as errors; do not treat them as successful.
