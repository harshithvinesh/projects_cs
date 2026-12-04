# TDS on income Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Record TDS per session so Earned counts what you received, with a per-client rate and a "TDS this FY" Overview widget.

**Architecture:** `Client.tdsRateBp` and `Consultation.tdsPaise` in PostgreSQL; "received" is always `feePaise − tdsPaise`, written into the session's income transaction by `syncIncome`. A new `GET /dashboard/tds` feeds a new board widget `tds`.

**Tech Stack:** Express 5, zod, Prisma 6, PostgreSQL 16, Vitest + Supertest · React 19, TanStack Query.

**Spec:** `docs/superpowers/specs/2026-12-04-tds-on-income-design.md`

## Global Constraints
- Money is integer paise; rates are integer basis points (1000 = 10%), range 0–5000.
- Default client rate 1000; existing sessions get `tdsPaise` 0 (no total changes).
- `0 <= tdsPaise <= feePaise`, enforced by zod/service (400) **and** a DB CHECK.
- Default TDS = `Math.round(feePaise * tdsRateBp / 10000)`.
- Every query filters by `userId`; another user's record → 404.
- Income transaction fingerprint stays `consultation:<id>`; its `amountPaise = feePaise − tdsPaise`.
- Widget id `tds` must be identical in `backend/src/modules/dashboard/dashboard.schema.js` and `frontend/src/features/dashboard/board/layout.js`; not in `DEFAULT_LAYOUT`.
- The app never files or pays tax; the widget only links to the official portal.
- No new dependencies. Commits end with `Co-Authored-By: Claude Opus 5.5 <noreply@anthropic.com>`.

## Review Focus
1. Lowering a session's fee below its stored TDS → 400 `TDS_TOO_HIGH`, never a 500 from the CHECK. (Task 1 test)
2. Odd fees round to whole paise and `tds + received === fee` exactly (fee 255555 at 10% → tds 25556). (Task 1 test)
3. Changing a client's rate never changes existing sessions; marking an old session PAID uses its stored TDS. (Task 1 test)
4. A 0% client → TDS 0 and income = full fee. (Task 1 test)
5. FY edges: a paid session at 31 Mar 23:30 IST counts in the old FY, not the new one. (Task 2 test)

---

### Task 1: TDS on clients and sessions (backend)

**Files:**
- Modify: `backend/prisma/schema.prisma` (Client, Consultation)
- Create: `backend/prisma/migrations/20261204130000_tds/migration.sql`
- Modify: `backend/src/modules/clients/clients.schema.js`, `clients.service.js`
- Test: `backend/src/modules/clients/clients.test.js`

**Interfaces:**
- Produces: `Client.tdsRateBp: Int`, `Consultation.tdsPaise: Int`; consultation JSON includes `tdsPaise`; client JSON includes `tdsRateBp`.
- Produces: `AppError('TDS_TOO_HIGH', 400, "TDS can't be more than the fee")`.

- [ ] **Step 1: Write the failing tests** in `clients.test.js` (new `describe('TDS')` reusing `me`, `other`, `ravi`):
  - `new client defaults to 10%`: `POST /api/clients {name:'Acme'}` → `tdsRateBp === 1000`.
  - `rate outside 0–5000 is rejected`: PATCH `{tdsRateBp: 5001}` → 400; `{tdsRateBp: -1}` → 400.
  - `TDS defaults from the client rate and income is what you received`: PAID session fee 300000 for a 1000 client → `tdsPaise === 30000`, income `amountPaise === 270000`.
  - `odd fee rounds to whole paise`: fee 255555 → `tdsPaise === 25556`, income `229999`.
  - `0% client → full fee`: client PATCHed to 0, PAID fee 100000 → tds 0, income 100000.
  - `explicit TDS wins`: create with `tdsPaise: 12345` → stored 12345.
  - `TDS above the fee`: create `{feePaise: 1000, tdsPaise: 1001}` → 400; PATCH an existing session (tds 30000) with `{feePaise: 20000}` → 400 `TDS_TOO_HIGH`.
  - `editing TDS updates the income`: PATCH `{tdsPaise: 0}` on a PAID session → income = fee.
  - `rate change leaves old sessions alone`: UNPAID session (tds 30000), PATCH client rate 0, PATCH session `{status:'PAID'}` → income 270000.
  - `another user's session/client → 404` on PATCH with `tdsPaise` / `tdsRateBp`.

- [ ] **Step 2: Run** `cd backend && npx vitest run src/modules/clients` — Expected: the new tests FAIL (unknown fields / amounts).

- [ ] **Step 3: Schema + migration.** `tdsRateBp Int @default(1000)` on Client, `tdsPaise Int @default(0)` on Consultation. Migration SQL adds both columns and
  `ALTER TABLE "Consultation" ADD CONSTRAINT "Consultation_tds_check" CHECK ("tdsPaise" >= 0 AND "tdsPaise" <= "feePaise");`
  plus `ALTER TABLE "Client" ADD CONSTRAINT "Client_tdsRate_check" CHECK ("tdsRateBp" BETWEEN 0 AND 5000);`. Apply with `npx prisma migrate deploy` on the local DB, then `npx prisma generate`.

- [ ] **Step 4: zod.** `tdsRateBp: z.coerce.number().int().min(0).max(5000)` (optional on create and update); `tdsPaise: z.coerce.number().int().min(0).max(2_000_000_000)` optional; consultation body `.refine` that `tdsPaise <= feePaise` when both are present.

- [ ] **Step 5: service.** `createConsultation`: if `tdsPaise` is undefined, fill `Math.round(feePaise * client.tdsRateBp / 10000)`. `updateConsultation`: compute the resulting fee and TDS from `existing` + `data`; if `tds > fee` throw `TDS_TOO_HIGH` before writing. `syncIncome`: `amountPaise: feePaise - tdsPaise` in create and update.

- [ ] **Step 6: Run** `npx vitest run src/modules/clients` then `npm test` — Expected: all PASS.

- [ ] **Step 7: Commit** `feat(clients): TDS rate per client and TDS per session` (schema, migration, module files, tests).

### Task 2: TDS totals, widget id, export, demo (backend)

**Files:**
- Modify: `backend/src/modules/dashboard/dashboard.service.js`, `dashboard.routes.js`, `dashboard.schema.js`
- Modify: `backend/src/modules/account/account.service.js` (CSV)
- Modify: `backend/prisma/seed.js`
- Test: `backend/src/modules/dashboard/dashboard.test.js`, `layout.test.js`, `backend/src/modules/account/account.test.js`

**Interfaces:**
- Consumes: Task 1 fields.
- Produces: `GET /api/dashboard/tds?from&to` (both required, same `summaryQuery` rules) → `{ data: { totalPaise: number, clients: [{ clientId, name, tdsPaise }] } }`, PAID sessions with `date` in `[from, to)`, `tdsPaise > 0` only, sorted by `tdsPaise` desc. Service `tdsTotals(userId, {from, to})`.
- Produces: `WIDGET_IDS` gains `'tds'` (last).

- [ ] **Step 1: Failing tests.**
  - `dashboard.test.js` `tds totals`: two clients, PAID sessions with TDS 30000 and 5000 + an UNPAID one with TDS 9000 + another user's PAID session → `totalPaise === 35000`, clients sorted, unpaid and other user excluded; missing `to` → 400.
  - FY edge: PAID session at `2027-03-31T18:00:00Z` (31 Mar 23:30 IST) is in `from=2026-03-31T18:30:00Z&to=2027-03-31T18:30:00Z` and not in the next FY range.
  - `layout.test.js`: PUT a layout containing `{id:'tds',x:0,y:0,w:4,h:3}` → 200.
  - `account.test.js`: sessions CSV header has `tds_inr` and `received_inr`; clients CSV has `tds_rate_pct` and `tds_paid_inr`.
- [ ] **Step 2: Run** `npx vitest run src/modules/dashboard src/modules/account` — Expected: FAIL.
- [ ] **Step 3: Implement** `tdsTotals` with `prisma.consultation.groupBy({ by: ['clientId'], where: { userId, status: 'PAID', date: {gte: from, lt: to}, tdsPaise: {gt: 0} }, _sum: { tdsPaise: true } })` then one name lookup scoped to `userId`; the route with `validate({ query: tdsQuery })` where `tdsQuery` is `summaryQuery` with both dates required; `'tds'` in `WIDGET_IDS`; CSV columns (`received_inr = fee − tds`, `tds_rate_pct = tdsRateBp / 100`, `tds_paid_inr` = sum of PAID sessions' TDS).
- [ ] **Step 4: Seed.** In `seed.js` `addSession` gets a `tdsPaise` (10% for two business clients, 0 for others, made-up names only) and writes income as `fee − tds`; clients get matching `tdsRateBp`.
- [ ] **Step 5: Run** `npm test` — Expected: all PASS (count reported).
- [ ] **Step 6: Commit** `feat(dashboard): TDS totals, tds widget id and TDS in CSV export`.

### Task 3: TDS in the session form, Clients page and Due & owed (frontend)

**Files:**
- Modify: `frontend/src/lib/money.js` (add `tdsFor`), `frontend/src/api/index.js` (`clientsApi.update`)
- Modify: `frontend/src/features/quick-add/ConsultationForm.jsx`, `forms.css` if needed
- Modify: `frontend/src/features/clients/ClientsPage.jsx`, `useClients.js`, `clients.css`
- Modify: `frontend/src/features/dashboard/DuesCard.jsx`
- Check script: `<scratchpad>/tds-check.mjs`

**Interfaces:**
- Produces: `tdsFor(feePaise: number, rateBp: number): number` = `Math.round(feePaise * rateBp / 10000)`; `clientsApi.update(id, body)`; hooks `useUpdateClient()` and `useUpdateSession()` (PATCH, invalidate clients, consultations and dashboard keys).

- [ ] **Step 1: Failing check** `tds-check.mjs`: `tdsFor(300000, 1000) === 30000`, `tdsFor(255555, 1000) === 25556`, `tdsFor(100000, 0) === 0`. Run `node <scratchpad>/tds-check.mjs` — Expected: FAIL (`tdsFor` not exported).
- [ ] **Step 2: Implement `tdsFor`**, run the check — Expected: PASS.
- [ ] **Step 3: Session form.** Fields: Fee, TDS (₹, prefilled `tdsFor(fee, client.tdsRateBp)`; a new client uses 1000), read-only "You receive ₹X". Typing a fee re-fills TDS until the TDS field has been edited by hand. Validation: TDS ≤ fee ("TDS can't be more than the fee"). Sends `tdsPaise`.
- [ ] **Step 4: Clients page.** Client detail header: "TDS rate" number input in % (0–50, step 0.01) saving `tdsRateBp` via `useUpdateClient` on blur/Enter, with an error line. Sessions table columns: Date · Status · Fee · TDS · Received; TDS cell is an editable ₹ input (saves `tdsPaise` via `useUpdateSession` on blur/Enter; server 400 shows inline). Totals "Received" / "Still owed" use `fee − tds`.
- [ ] **Step 5: Due & owed.** Owed amount and the WhatsApp reminder use `feePaise - tdsPaise`.
- [ ] **Step 6: Verify** `npm run lint` and `npm run build` pass; in the browser (desktop and 375 px): log a ₹3,000 session for a 10% client → TDS ₹300, receive ₹2,700, Earned rises by ₹2,700; edit TDS to 0 on the Clients page → Earned rises by ₹300; set a client to 0% → new session TDS ₹0.
- [ ] **Step 7: Commit** `feat(clients): TDS in the session form and on the Clients page`.

### Task 4: "TDS this FY" widget and docs

**Files:**
- Create: `frontend/src/features/dashboard/TdsCard.jsx`
- Modify: `frontend/src/api/index.js` (`dashboardApi.tds`), `useDashboard.js` (`useTds(params)`), `board/widgets.jsx`, `board/layout.js` (`WIDGET_IDS`, `SIZES.tds = { w: 4, h: 3, minW: 3, minH: 3 }`), `dashboard.css`
- Modify: `docs/API.md`, `docs/DATABASE.md`, `docs/PRD.md` (§3 as-built row, §8 fields: `tdsPaise` + `tdsRateBp`, received is derived), `README.md` feature list if it lists features
- Check script: `<scratchpad>/layout-check.mjs` (expects `tds` in `WIDGET_IDS`)

**Interfaces:**
- Consumes: Task 2 endpoint; `periodBounds('fy', now)` and `fyLabel` from `src/lib/dates.js`.
- Produces: widget `tds` `{ title: 'TDS this FY', hint: 'Tax clients deducted, to check against Form 26AS' }`.

- [ ] **Step 1: Failing check.** Update the `WIDGET_IDS` assertion in `layout-check.mjs` to end with `'tds'`; run — Expected: FAIL.
- [ ] **Step 2: Implement** layout ids/sizes, `dashboardApi.tds`, `useTds`, `TdsCard`: header "TDS · FY 2026–27" (via `fyLabel`), total with "claimable", per-client rows (top 5), link "Check against Form 26AS / AIS →" to `https://www.incometax.gov.in/` (`target="_blank" rel="noreferrer"`), loading skeleton, error with retry, empty state "No TDS deducted this year". Always uses the current FY regardless of the Overview period.
- [ ] **Step 3: Run** the layout check — Expected: all pass. `npm run lint`, `npm run build` — pass.
- [ ] **Step 4: Browser check:** Edit layout → add "TDS this FY" → shows the Task 3 sessions' TDS; Done; reload keeps it; empty state on an account with no TDS.
- [ ] **Step 5: Docs** updated as listed (API endpoint + fields, DATABASE fields + CHECKs, PRD F13 as built).
- [ ] **Step 6: Final checks:** backend `npm test`, frontend `npm run lint` + `npm run build`, both check scripts.
- [ ] **Step 7: Commit** `feat(overview): TDS this FY widget` and `docs: TDS on income`.
