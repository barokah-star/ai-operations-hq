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

## Deploy with GitHub Pages

A workflow is committed at `.github/workflows/deploy-barokahos.yml`. It publishes the static app from `workspaces/prb/barokahos` whenever that folder changes on `main`.

One-time repository setup:
1. Open the repository on GitHub.
2. Go to Settings → Pages.
3. Under Build and deployment, choose **GitHub Actions** as the source.
4. Open Actions and check the workflow named **Deploy BarokahOS to GitHub Pages**. The first deployment should publish the site URL shown in the workflow deployment environment.
5. In Supabase Dashboard → Authentication → URL Configuration, set that published URL as the Site URL and add it to Redirect URLs.

The Pages workflow was added to the repository, but deployment has not yet been confirmed. Do not share a live URL until GitHub Actions reports a successful deployment.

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
