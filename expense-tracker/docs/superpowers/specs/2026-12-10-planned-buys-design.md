# Planned buys ("Saving for") — design

Status: draft, waiting for approval · 2026-12-10 · PRD id: F35 (new)

## Why

The owner wants to **plan bigger buys without blowing the budget**. A ₹60,000 laptop is more than one month's slack, so it has to be saved up for over a few months, and while it is being saved for, that money must not look spendable on the Budget card.

## What it is

A list of things to buy. Each item has a name, a price and a **buy-by month**. The app splits what is left to save into a monthly **set-aside**. Each month the owner ticks "set aside ₹X" once they have really moved the money (an honest record, not an assumption). A skipped month makes the remaining months bigger. When the thing is bought, *Bought* records the real expense and closes the item.

```
Saving for                                    ₹28,000 this month
Laptop        ₹60,000 by Mar   ███████░░░░  ₹40,000 saved   [✓ set aside ₹20,000]
Bike service   ₹8,000 by Jan   ░░░░░░░░░░░   ₹0 saved       [ set aside ₹8,000 ]
```

## Goals

- Add, edit and delete planned buys (name, price, buy-by month, optional category).
- Show for each: saved so far, this month's set-aside, months left, a progress bar.
- Tick this month's set-aside (amount prefilled, editable); undo a tick.
- The Budget card counts this month's set-asides as **committed**, like bills still due, so "left" is what can really be spent.
- *Bought*: enter the price actually paid (prefilled), record one expense, close the item; undo it.
- Set-aside history and items in the CSV export.

## Non-goals

- No real money moves, no bank link, no separate "savings account" balance.
- No ticking past months (a missed month is just made up later).
- No sharing, links to shops, price tracking or reminders (push is F27, Later).
- No per-category budgets (F11, Later).

## Anti-goals (would be a failure even if it works)

- **Double counting:** money set aside in Jan and Feb must not hit the budget again in March when the item is bought.
- Set-asides showing up as *Spent*, or shrinking the Saved card, before anything is bought.
- The app claiming money was saved that the owner never confirmed.

## Approaches considered

- **A. Own module with a set-aside log (picked by the owner).** `PlannedBuy` plus one `SetAside` row per item per month. Saved = sum of rows; undo and history come free; matches Budget/Target code.
- B. Reuse Bills as a monthly "set-aside bill". Rejected: paying a bill records an expense (Spent/Saved would be wrong) and a bill's amount is fixed, so it can't recalculate after a skipped month.
- C. One `savedPaise` counter per item. Rejected: no per-month history, unclean undo, "ticked this month?" is fiddly.

## Decided by the owner

- Save up over months (not "does it fit this month").
- Saved = only what the owner confirms each month.
- Approach A.

## The rules (my calls, from the owner's goals)

All months are IST calendar months (`YYYY-MM`), like Budget.

- **Months left** = months from this month to the buy-by month, inclusive; at least 1. A buy-by month in the past still gives 1 (the whole remainder is due now) and the item shows *past buy-by*.
- **Planned this month** = ceil((price − saved before this month) ÷ months left) to the rupee, never below 0. Saved before this month excludes this month's tick, so ticking doesn't change the plan.
- **Tick:** one `SetAside` per item per month (unique), amount prefilled with the plan, editable from ₹1 up to what is left to save. Only for the current month. Undo deletes it. Saved = sum of the item's set-asides.
- **Committed on the Budget card** (and everything that reads it: Rainy sky, Autumn latte, Classic window weather):
  `committed = spent + bills still due + Σ open items' (this month's tick if ticked, else planned this month) − covered`
  where **covered** = for items bought this month, min(saved *before this month*, price paid). This is what stops double counting: the part set aside in earlier months is taken back out of this month's committed, because it was committed in those months already. This month's own share stays counted (example: ₹60,000 laptop, ₹20,000 set aside in Jan and in Feb, bought in Mar → Mar commits ₹60,000 − ₹40,000 = ₹20,000, the same as its planned set-aside).
- An item reaching its price (saved ≥ price) shows *Ready to buy* and plans ₹0.
- **Bought:** price paid (prefilled with the price, editable), date = now. Creates one `EXPENSE` transaction (`source: MANUAL`, item's category, fingerprint `buy:<id>`, title = item name), sets `boughtAt`, `paidPaise`, `transactionId`. It stays in *Spent* and the Saved card like any expense; only the Budget card subtracts *covered*. Undo deletes the transaction and reopens the item (same as unpaying a bill). Bought items drop off the widget after the month they were bought in; they stay in the export.
- **Delete** an item removes it and its set-asides (nothing was spent; it just stops being tracked). A bought item's expense stays.
- **Limits:** price ₹1 – ₹1 crore (100 – 1,000,000,000 paise), name 1–60 chars, buy-by month from this month to 60 months ahead, at most 20 open items.
- **Editing** (my call): price may drop below what is saved (the item turns *Ready to buy*, plan ₹0); a new buy-by month must be this month or later, the same rule as creating, but an item already past its buy-by stays *late* until edited.
- **No budget set** (my call): the Budget card still lists *Set aside*, but the skies keep using spent ÷ earned as today, so set-asides don't move them.
- **Demo:** writes answer 403 `DEMO_READ_ONLY` like bills; the demo seed gets two made-up items with a set-aside or two.

## Data

```
PlannedBuy  id, userId (cascade), name VarChar(60), pricePaise Int, buyBy VarChar(7),
            categoryId? (SetNull), boughtAt?, paidPaise?, transactionId? (unique, SetNull),
            createdAt, updatedAt;  index (userId, boughtAt)
SetAside    id, userId (cascade), plannedBuyId (cascade), month VarChar(7), amountPaise Int,
            createdAt;  unique (plannedBuyId, month)
```
CHECKs like IncomeTarget: price range, month format, amount > 0.

## API (`/api/planned-buys`, auth, zod, every query by userId, other users' items 404)

| Method | Path | Does |
|---|---|---|
| GET | `/` | Open items plus items bought this month, each with `savedPaise`, `plannedPaise`, `tickedPaise` (this month or null), `monthsLeft`, `status` (`saving` / `ready` / `late` / `bought`); and `totals: { setAsidePaise, coveredPaise }` for the Budget card |
| POST | `/` | Create |
| PATCH | `/:id` | Edit name, price, buy-by, category (not when bought) |
| DELETE | `/:id` | Delete |
| PUT | `/:id/set-aside` | Tick this month `{ amountPaise }` (upsert) |
| DELETE | `/:id/set-aside` | Undo this month's tick |
| POST | `/:id/bought` | `{ paidPaise }`, 409 if already bought |
| DELETE | `/:id/bought` | Undo bought, 409 if not bought |

CSV export: a `planned-buys` dataset (name, price, buy-by, saved, bought date, paid) and `set-asides` (item, month, amount).

## UI

- Overview widget **Saving for** (full width, under Target in new layouts; `repair()` adds it like it added Target). Header: total to set aside this month; *Add*.
- Rows: name, price, "by Mar", bar (saved ÷ price), saved, and one action: the set-aside tick (shows ✓ and amount when done, tap to undo), *Ready to buy* → *Bought*, *past buy-by* in the late style.
- Item menu: edit, bought, delete (confirm).
- Empty state: "Planning a bigger buy? Add it and save up month by month."
- Budget card: a new line in its breakdown, **Set aside**, next to Bills still due.
- Loading skeleton, error with retry, follows the mood tint, Lab notebook style, reduced motion respected. Amounts blur with Hide amounts.
- Query keys: invalidate the planned-buys list and the dashboard keys after every write (Bought changes Spent).

## Left to the builder

Exact copy, widget height, the add/edit form layout (reuse the Bills form pattern), whether `totals` is computed in the service or a small pure helper (a pure helper is easier to test), and the order of rows (I'd sort by buy-by month).

## Docs to update

PRD (F35 row, §3 as built, screens, data), API.md, DATABASE.md, DESIGN.md (widget), ARCHITECTURE only if a new module list exists.
