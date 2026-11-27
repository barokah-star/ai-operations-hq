# PRB Digital Ecosystem Blueprint

**Version:** 1.1  
**Status:** Initial design / prototype  
**Cost principle:** Rp0 first  
**Design direction:** Premium minimal, black + emerald teal  
**Owner approval:** Required before public deployment or external integrations

## 1. Product vision

Build one official digital entry point for Pangkas Rambut Barokah and evolve the internal system into a recording and operational control platform for its branches.

**Core focus: business records, not customer booking or customer profiles.**

The public website and internal recording system are separate modules:
- Public website: PRB profile, services, prices, branch information, and contact details.
- Internal PRB system: records of transactions, revenue, expenses, cash, staff/branch remittances, and operational reports.

## 2. V1 public website scope

- Responsive official website.
- Business introduction.
- Service and price display.
- Three branch cards.
- Contact section prepared for verified contact links.
- Search-engine metadata and mobile-friendly layout.
- No paid API, customer account, booking form, or fabricated contact/location data.

## 3. Internal recording system modules

| Module | Purpose | Priority |
|---|---|---|
| Daily transaction log | Record each service transaction or daily totals | Core |
| Revenue summary | Revenue by day, branch, and service | Core |
| Expense log | Record shop operating expenses | Core |
| Cash / closing record | Opening cash, cash in/out, closing balance | Core |
| Staff and branch remittance | Record barber setoran and shop share according to PRB rules | Core |
| Branch report | Compare branch performance | Core |
| Owner dashboard | Consolidated overview of all branches | Core |
| Inventory / supplies | Track consumables when needed | Later |
| Payroll / incentives | Record staff pay and incentives | Later |

No customer booking, customer account, member profile, or customer visit-history database is planned.

## 4. Information architecture

Public:
- Home
- Services and prices
- Branches
- About PRB
- Contact

Internal (authenticated, separate from public website):
- Overview
- Daily records
- Transactions / revenue
- Expenses
- Cash closing
- Staff and remittance records
- Branch reports
- Owner dashboard
- Settings and audit history

## 5. Recording principles

- Every record must have date/time, branch, amount, category, and recorder.
- Separate gross revenue, expenses, cash movement, and remittance. Do not treat them as interchangeable.
- Corrections should create an audit trail rather than silently erase prior records.
- Daily closing should show opening cash, recorded cash in, recorded cash out, expected closing cash, and actual counted cash.
- Branch comparisons must use consistent definitions.
- Start with simple manual recording; automate only after the real PRB workflow is confirmed.
- Reports should be exportable (CSV) so the business is not locked into the application.

## 6. Architecture principles

- Start with a static frontend to avoid hosting and database costs.
- Keep customer-facing website separate from the private admin system.
- Keep branch and service data structured and configurable.
- Do not collect customer personal data because it is not required for the chosen scope.
- Keep secrets and API keys out of the browser and source repository.
- Use authentication, role-based permissions, and audit logs before storing real financial records.
- Require Owner approval for public deployment, external integrations, financial-rule changes, and data migrations.

## 7. Zero-cost initial stack

- HTML, CSS, JavaScript for the public website.
- GitHub for version control.
- Cloudflare Pages free static hosting, subject to its current terms and limits.
- Prototype internal recording UI can begin as local/static mock data only.
- Real multi-user financial records require a protected backend and database. Do not store real financial data in a public static site or a public Git repository.

## 8. Data quality register

Known but must be re-confirmed before publication:
- PRB has three branches.
- Teluk Gong is identified as Branch 1.
- Branch 1 price information available: adult haircut Rp25,000; child haircut Rp20,000; bald haircut Rp30,000; black hair coloring Rp55,000.

Not yet verified:
- Full addresses and map coordinates.
- Official phone / WhatsApp numbers.
- Operating hours and holidays per branch.
- Service and price lists for Branch 2 and Branch 3.
- Staff names/roles and current setoran rules.
- Expense categories and cash-closing procedures.
- Official logo asset and approved photography.
- Whether the price list remains current.

## 9. Draft data model

- Branch: id, name, address, map_url, contact, hours, holiday_rules, active.
- Service: id, branch_id, name, description, price, active, updated_at.
- Staff: id, branch_id, display_name, role, active.
- Transaction: id, branch_id, staff_id, service_id, quantity, amount, payment_method, recorded_at, recorded_by.
- Expense: id, branch_id, category, description, amount, paid_at, recorded_by, receipt_reference.
- CashClosing: id, branch_id, business_date, opening_cash, cash_in, cash_out, expected_closing, actual_closing, difference, closed_by, closed_at.
- Remittance: id, branch_id, staff_id, business_date, gross_amount, shop_share, staff_share, paid_amount, status, recorded_by.
- AuditLog: id, actor, action, entity_type, entity_id, before_value, after_value, timestamp.

The data model is a draft. Final transaction and remittance fields must follow PRB's actual operating and setoran rules.

## 10. Release gates

Before public website launch:
1. Owner verifies branch information and prices.
2. Owner approves logo, photos, and copy.
3. Test mobile and desktop layout.
4. Test navigation and all links.
5. Check accessibility basics and metadata.
6. Confirm no secrets or private financial data are present.
7. Owner explicitly approves deployment.

Before internal records go live:
1. Confirm how each branch records haircut services and payments.
2. Confirm how staff setoran and shop share are calculated.
3. Confirm expense and cash-closing rules.
4. Define user roles and permissions.
5. Test calculations against sample days.
6. Enable audit logs and backups.
7. Owner approves real-data use.

## 11. Phased roadmap

- V1: Public PRB profile website.
- V1.1: Verified branch contacts, maps, and opening hours.
- V2: Private daily recording prototype (revenue, expenses, cash closing, remittance).
- V3: Protected multi-branch recording backend and owner reports.
- V4: POS-style transaction entry and exportable financial reports.
- V5: Operational analytics and optional inventory / incentive records.

No booking or customer database phase is included.
