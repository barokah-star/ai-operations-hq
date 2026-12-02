# BarokahOS — Product & MVP Specification

**Status:** Draft for implementation  
**Workspace:** PRB  
**Purpose:** Online daily financial recording for Pangkas Rambut Barokah's branches.

## 1. Product direction

Build BarokahOS as a responsive **Progressive Web App (PWA)**. Staff and owner open it in a browser on a phone or computer; it can be added to the phone's home screen. Do not build a separate native Android app for the MVP.

The app is a practical record-keeping tool first. AI agents, automation, marketing features, and other HQ capabilities are explicitly out of scope until the core app is reliable.

## 2. MVP navigation

Keep the six sections from the existing prototype:

1. Beranda
2. Kasir
3. Pengeluaran
4. Kalender
5. Riwayat
6. Pengaturan

## 3. Users and access

- **Owner:** can view and manage all branches, staff, services, and reports.
- **Staff:** can create and view records for their assigned branch only.
- Every user must sign in. Branch restrictions must be enforced by the database/server authorization layer, not only by hiding UI elements.
- Owner-only actions require an authenticated owner account. A PIN may be an additional convenience check, but must not replace secure authentication.
- Record who created or changed each transaction.

## 4. Core records

### Branch
- id
- name
- active status

### User profile
- auth user id
- display name
- role (owner or staff)
- assigned branch id (staff)
- active status

### Transaction
- id
- branch id
- transaction date/time
- record type (income or expense)
- service or expense category
- amount in IDR
- payment method (cash, QRIS, or other)
- barber/staff attribution when relevant
- optional note
- created by user id
- created/updated timestamps

Use integer rupiah amounts, not floating-point values. Keep records in one database; monthly reports are date-filtered views, not separate databases.

## 5. Initial service defaults

These are editable in Pengaturan:
- Dewasa: Rp25.000
- Anak-anak: Rp20.000
- Botak licin: Rp30.000
- Semir hitam: Rp55.000

Support at least three barber/staff slots per branch, with editable names. Do not assume all branches have the same staff.

## 6. Reports and history

- Beranda: today's income, expenses, net total, and transaction count for the user's permitted branch scope.
- Kasir: enter a service transaction and payment method.
- Pengeluaran: record an expense with amount, category, date, and optional note.
- Kalender: browse/select a date and inspect that day's totals and entries.
- Riwayat: filter records by date range, branch (owner only), record type, and payment method.
- Monthly view: show income, expenses, net total, and transaction list for a selected month.
- Owner can compare branches and view combined totals.

Do not permanently delete financial records in ordinary staff flows. Corrections should be audited; any void/delete capability is owner-only and preserves an audit trail.

## 7. Data and hosting direction

Preferred free-first MVP candidates:
- Web hosting: Cloudflare Pages.
- Database and authentication: Supabase Postgres/Auth, subject to verifying current free-tier limits before production use.

GitHub stores source code; it is not the live transaction database. Do not store service-role keys or database secrets in frontend code or the repository.

Before real daily use:
- Configure row-level security or equivalent server-side authorization.
- Test staff isolation across branches and owner access.
- Establish a manual export/backup routine and document free-tier inactivity/backup limitations.
- Keep the app usable on mobile screens and on a slow connection.

## 8. MVP acceptance checks

- A staff account at Branch A cannot read or alter Branch B records, including by changing request parameters.
- Owner can see Branch A, Branch B, Branch C, and combined totals.
- A transaction entered on one device appears after sign-in on another device.
- Date and month filters return correct totals and entries.
- Income, expense, and net calculations are correct in IDR.
- Refreshing or closing the browser does not lose saved records.
- No secrets are exposed in client code or committed to Git.
- Existing prototype labels and essential workflow are retained unless explicitly agreed otherwise.

## 9. Build sequence

1. Inspect and preserve the current prototype.
2. Confirm schema and access rules.
3. Create database tables, policies, and seed/configuration approach.
4. Build responsive app shell and sign-in.
5. Implement Kasir and Pengeluaran with durable database writes.
6. Implement Beranda, Kalender, and Riwayat reports.
7. Implement Pengaturan, branch/user administration, and owner view.
8. Test branch isolation, totals, mobile layout, and data persistence.
9. Deploy only after tests pass; then enter real transactions.

## 10. Explicitly deferred

- AI features and automated agents
- QRIS provider integration/automatic reconciliation
- Payroll, profit sharing, inventory, and accounting exports
- Automated publishing or marketing
- Native Android application
