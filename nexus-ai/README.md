# NEXUS AI (Day 2 – interactive frontend)
```
npm install
npm run dev
```
Open http://localhost:5173. All state lives in `src/AppContext.jsx` and persists to localStorage
(key `nexus-ai-state-v2`). Use Settings → "Reset Demo Data" to restore the seed data in `src/data/seed.js`.

## SupplyGuard (updated)
Tabs: Overview, Godowns, Inventory, Purchase Orders, Weekly Update, Stock History. All data lives in `AppContext` + localStorage (`nexus-ai-state-v3`; the older v2 data is migrated automatically).
- Purchase orders: Draft → Pending → Approved → Received (or Cancelled). Only *receiving* an Approved PO adds stock, once.
- Supplier performance and risk panels are calculated from purchase orders (`src/supplyLogic.js`).
- Currency from Settings is applied through `money()` in `src/utils.js` (symbol/format only, no FX conversion).
