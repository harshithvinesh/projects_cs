# TDS on income (PRD F13): design

Status: waiting for approval · Date: 2026-12-04

## Why
Business clients pay the fee minus TDS (usually 10%, section 194J). Today a paid session creates income for the **full fee**, so Earned and Saved are higher than what reached the bank, and there is nowhere to see the TDS to check against Form 26AS / AIS.

## Decided with the owner
- **Earned counts what you received.** A paid session's income transaction is `fee − TDS`. TDS is shown separately as "claimable", never as spending.
- **Per-client rate**, 10% by default, 0% for individuals who don't deduct; edited on the Clients page.
- **Per-session TDS** is filled from the client's rate and can be changed (clients round or deduct differently).
- **Existing sessions get TDS 0**, so no total you've already seen changes.
- **Yearly view:** an Overview widget "TDS this FY" (in the widget library), counting **paid** sessions only, per client, with a link to the official income-tax portal. The app never files or pays anything.
- **Out of scope:** advance tax (F21), GST threshold.

## Approaches
1. **Store TDS on the session; "received" is worked out (chosen).** `Consultation.tdsPaise`; received = `feePaise − tdsPaise` everywhere. One source of truth, nothing to keep in step.
2. Store both `tdsPaise` and `receivedPaise` (what PRD §8 lists). Two numbers that can disagree with the fee; needs a rule for which wins on edit. Rejected; PRD §8 and DATABASE.md are updated to match.
3. Record TDS as its own transaction. Would show up as spending or income and distort Earned/Spent. Rejected.

## Design
**Database** (one migration)
- `Client.tdsRateBp Int @default(1000)`: rate in basis points (1000 = 10%), integer like all money rules. Range 0–5000.
- `Consultation.tdsPaise Int @default(0)`, with a CHECK `0 <= tdsPaise <= feePaise`.
- Existing rows: clients get 1000, sessions get 0 (the defaults).

**API**
- Client create/update accept `tdsRateBp` (0–5000).
- Consultation create/update accept `tdsPaise`. On create, if it's left out, the server fills it with `round(fee × rate / 10000)` from the client. On update it's never recomputed silently; a fee change that would leave `tdsPaise > feePaise` is a 400.
- `syncIncome` writes `amountPaise = feePaise − tdsPaise` (fingerprint `consultation:<id>` unchanged).
- `GET /dashboard/tds?from&to` → `{ totalPaise, clients: [{ clientId, name, tdsPaise }] }`: paid sessions in the range, by session date, largest first. Only the caller's data.
- Layout: new widget id `tds` in `WIDGET_IDS` (backend schema and frontend), not in the default layout.

**Frontend**
- Session form (Quick add and editing): Fee, TDS (prefilled from the client's rate, editable; changing the fee re-fills TDS until you type in TDS yourself), and a read-only "You receive" line.
- Clients page: TDS rate field (in %, stored as basis points).
- Widget "TDS this FY": total claimable, per-client list, "Check against Form 26AS / AIS →" (opens the income-tax portal in a new tab). Uses the existing FY helpers in `src/lib/dates.js`; empty state when nothing was deducted.
- Due & owed "You're owed" shows the amount you'll receive (fee − TDS).

**Export:** sessions CSV gains `tds_inr` and `received_inr`; clients CSV gains `tds_rate_pct` and `tds_paid_inr`.

**Demo seed:** a few made-up sessions with TDS so the widget isn't empty.

## Tests
- Paid session → income = fee − TDS; editing TDS updates the income; unpaid → no income.
- Create without `tdsPaise` uses the client's rate; TDS > fee → 400; rate outside 0–5000 → 400.
- `/dashboard/tds`: sums only PAID sessions in range, per client; another user's sessions never counted; validation error on bad dates.
- Layout accepts `tds`; CSV columns present.

## Left to the builder
Exact copy and widget styling (follow DESIGN.md); the portal link URL; where the rate field sits on the Clients page.
