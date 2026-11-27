# PRB Admin V1 Prototype

A mobile-friendly, browser-only recordkeeping prototype for PRB's three branches.

## Open locally

Open `index.html` in a modern browser, or run:

```bash
python -m http.server 8001
```

Then visit `http://localhost:8001`.

## Included

- Daily barber revenue entry by adult, child, bald, and (where enabled) black hair coloring counts.
- Separate cash and QRIS amounts.
- Branch-specific editable prices.
- Upload and preview one QRIS image per branch.
- Cash-in and cash-out notes.
- History filters by branch, month, and record type.
- Monthly and yearly revenue summaries, including barber summaries.
- JSON export/import backup.

## Important storage limitation

This prototype stores data in the browser's localStorage on the current device/browser only. It does not sync across devices, provide user accounts, or guarantee permanent archival. Export JSON backups regularly. QRIS images are stored as browser data and are included in JSON backups.

Do not use this prototype as the only store for real financial records. A protected backend, database, authentication, access roles, and automated backups are required before multi-device or production use.

## Price assumptions

Default prices are provisional:
- Branch 1: adult Rp25,000; child Rp20,000; bald Rp30,000; black coloring Rp55,000.
- Branch 2 and 3: adult Rp25,000; child Rp20,000; bald Rp30,000; black coloring unavailable.

Review all prices and service availability before entering real records. Existing entries keep a snapshot of the prices used at the time of entry.

No booking, customer database, QRIS payment API, or automatic QRIS notification is included.
