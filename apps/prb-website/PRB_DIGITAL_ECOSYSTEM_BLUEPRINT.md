# PRB Digital Ecosystem Blueprint

**Version:** 1.0  
**Status:** Initial design / prototype  
**Cost principle:** Rp0 first  
**Design direction:** Premium minimal, black + emerald teal  
**Owner approval:** Required before public deployment or external integrations

## 1. Product vision

Create one official digital entry point for Pangkas Rambut Barokah and evolve it into an operational platform for its branches. The website is the customer-facing layer; internal business tools are separate protected modules.

## 2. V1 scope

- Responsive official website.
- Business introduction.
- Service and price display.
- Three branch cards.
- Contact section prepared for verified WhatsApp links.
- Search-engine metadata and mobile-friendly layout.
- No paid API, no customer account, no backend, and no fabricated contact/location data.

## 3. Information architecture

- Home
- Services and prices
- Branches
- About PRB
- Contact

## 4. Future platform modules

| Module | Purpose | Phase |
|---|---|---|
| Branch directory | Verified address, map, hours, contacts | V1.1 |
| WhatsApp contact | Direct customer inquiry | V1.1 |
| Booking / queue | Customer appointment or walk-in queue | V2 |
| Customer/member | Consent-based customer profile and visit history | V3 |
| Branch operations | Staff, shifts, services, daily summaries | V3 |
| PRB POS | Transactions, payments, daily closing | V4 |
| Owner dashboard | Consolidated branch performance | V4 |
| Marketing analytics | Campaign and customer acquisition insights | V5 |

## 5. Architecture principles

- Start with a static frontend to avoid hosting and database costs.
- Keep customer-facing website separate from internal administration.
- Store business facts in structured data, not duplicated across page templates.
- Keep branches independently configurable.
- Do not collect personal data until there is a clear purpose, consent flow, retention policy, and access control.
- Use a provider-agnostic integration layer when backend services are introduced.
- Keep secrets and API keys out of the browser and source repository.
- Require Owner approval for public deployment, customer messaging, payments, and data migrations.

## 6. Zero-cost initial stack

- HTML, CSS, JavaScript.
- GitHub for version control.
- Cloudflare Pages free static hosting, subject to its current terms and limits.
- No build process and no runtime API dependency.

## 7. Data quality register

Known but must be re-confirmed before publication:
- PRB has three branches.
- Teluk Gong is identified as Branch 1.
- Branch 1 price information available: adult haircut Rp25,000; child haircut Rp20,000; bald haircut Rp30,000; black hair coloring Rp55,000.

Not yet verified in this project:
- Full addresses and map coordinates.
- WhatsApp/phone numbers.
- Operating hours and holidays per branch.
- Service/price lists for Branch 2 and Branch 3.
- Official logo asset and approved photography.
- Whether the price list remains current.

## 8. Release gates

Before publishing:
1. Owner verifies all business data.
2. Owner approves logo, photos, copy, and pricing.
3. Test mobile and desktop layout.
4. Test navigation and all links.
5. Check accessibility basics and metadata.
6. Confirm no secrets or private customer data are present.
7. Owner explicitly approves deployment.

## 9. Future data model (draft)

- Branch: id, name, address, map_url, whatsapp, hours, holiday_rules, active.
- Service: id, branch_id, name, description, price, active, updated_at.
- Booking: id, branch_id, service_id, customer_contact, appointment_at, status, consent_at.
- Staff: id, branch_id, display_name, role, active.
- Transaction: id, branch_id, staff_id, service_id, amount, payment_method, created_at.

Booking, customer, staff, and transaction data require authentication, authorization, audit logs, and a privacy policy before implementation.

## 10. Current prototype status

- [x] Static responsive landing page.
- [x] Black and emerald teal visual system.
- [x] Service cards based on currently known Teluk Gong price notes.
- [x] Three branch cards without invented addresses.
- [x] Mobile navigation.
- [x] Free-hosting deployment guide.
- [ ] Verified branch data.
- [ ] Owner review.
- [ ] Public deployment.
