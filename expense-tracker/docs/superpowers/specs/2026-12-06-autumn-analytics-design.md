# Autumn: the Analytics page ("Your year")

Status: approved by the owner on 6 Dec 2026 from the demo `docs/design/mood-demos/analytics-year.html`
("this is only for autumn, yes plan it").

## Intent

Autumn's line is "Calm, steady, a little nostalgic." Instead of a sky that reacts to today, Autumn gets a page
that looks back over the **Indian financial year** (April to March): a notebook of pressed leaves, one per
month, showing how much of each month's earnings you kept, with exact charts under it. It is the one place in
the app that shows the whole year at once.

## Who sees it

- **Only accounts on the Autumn mood** (owner's decision). On Autumn the main navigation (top bar and phone tab
  bar) gets an **Analytics** item after Clients, linking to `/analytics`.
- On any other mood there is no nav item, and `/analytics` redirects to `/`. Switching mood in Settings adds or
  removes the item straight away.
- The demo account sees it like anyone else on Autumn (read only; the page changes nothing).

## The page, top to bottom (as in the demo)

1. **Header:** crumb `ANALYTICS / FY 2026–27`, title "Your *year,* so far", a line with months in, clients and
   sessions this FY, and a **This FY / Last FY** switch.
2. **Pressed leaves** (card, with a month panel beside it; the panel goes under it on phones):
   - 12 slots, April to March, 6 × 2 (4 × 3 when the notebook is narrower than 520 px), on a ruled notebook
     page tilted slightly, with punched holes and a margin line in the mood tint.
   - Each past month: a leaf (maple, ginkgo, oak, birch in turn), taped in, labelled with the month and its
     exact **% kept** = (earned − spent) ÷ earned, rounded.
   - **Leaf look:** paper leaf with ink outline, **coloured in from the stem up** with the mood tint, in
     proportion to % kept, full at 40%. **Spent more than earned** (kept < 0, or nothing earned but something
     spent): dry, cracked brown leaf, % in brown. **Nothing earned or spent:** empty slot with "—".
     Red is never used for a good month.
   - **This month:** its slot is empty and the leaf hangs over it, swinging slightly, label ends in "…".
     Future months: empty dashed slots. On Last FY every month is pressed.
   - **Tap or keyboard (Enter/Space) on a leaf** selects it; the panel shows the month name, earned, spent,
     kept (₹ and %), top category and one line: kept < 0 "You spent more than you earned this month.",
     ≥ 25% "One of your best months for keeping money.", < 10% "A thin month: most of what came in went
     out.", else "A steady month."; this month adds "This leaf is pressed into the page on 1 <next month>."
     Default selection: this month (Last FY: March).
   - Legend: coloured in up to the share kept (full at 40%); dry and cracked: spent more than earned.
3. **Year totals:** Earned, Spent, **Kept** (highlighted in the tint, with "N% of what came in") and
   **Best month** (highest % kept, with its %). *(Runway from the demo is dropped: the app has no account
   balance to divide, and F23 is not built. Builder's call, approved with this spec.)*
4. **Earned vs spent:** grouped monthly bars (earned solid, spent outlined and hatched), future months as dashed
   outlines, with the **% kept line** in the tint on a right-hand axis (−10% to 40%; overspent dots brown).
5. **Where it went:** top 5 expense categories this FY with a bar each (first in the tint), and the change
   against the same months of the previous FY ("▲ 12% vs last FY"; up in `--negative`, down muted; no figure
   when last year had none).
6. **Earnings by client:** income from paid sessions this FY per client (after TDS, top 5, then "N others"),
   bar + % of earnings; income not linked to a session is one row "Other income". When the top client is
   ≥ 35% of earnings: "*Name* brings in N% of what you earn. Worth keeping in mind if they slow down."
7. **When you spend:** heatmap of expense amounts this FY by weekday (Mon–Sun) × 4-hour slot (0–4 … 20–24,
   India time), shaded in the tint, with a one-line insight naming the busiest weekday and slot.
8. **TDS this year:** total TDS on paid sessions this FY and a link to the income-tax portal (same link as the
   Overview's TDS card).

All amounts respect **Hide amounts** (F25) like the Overview. Loading: skeletons; errors: retry; a new account
with nothing this FY: the notebook with empty slots and the line "Your first leaf appears at the end of this
month." Effects off or reduced motion: no swinging or shivering.

## Data: one new endpoint

`GET /api/dashboard/year?fy=2026` (`fy` = the April start year; default the current FY; 2000 up to the current
FY, else 400). Everything in paise, IST months, only the logged-in user's records:

```
{ fy, from, to, monthsIn,                 // monthsIn: 1–12 for this FY, 12 for a past one
  clients, consultations,                 // distinct clients and non-cancelled sessions this FY
  months: [{ month: "2026-04", earnedPaise, spentPaise, topCategory: { name, spentPaise } | null }] ×12,
  totals: { earnedPaise, spentPaise, savedPaise },
  categories: [{ categoryId, name, spentPaise, lastYearPaise }] ≤5,   // lastYear = same months a year earlier
  clientEarnings: [{ clientId, name, earnedPaise }], otherIncomePaise,
  heat: [[paise ×6] ×7],                  // weekday Mon–Sun × 4-hour slots, expenses only
  tdsPaise }
```

Approaches considered: (1) **one `year` endpoint** (picked: one request, easy to test, user isolation in one
place); (2) reuse `trend`, `categories`, `tds` and the 90-day spend list from the browser (5+ requests, the
spend list caps at 500 rows and 90 days, so a year's heatmap would be wrong); (3) a separate `analytics` module
(more files for one route; it belongs with the dashboard numbers).

## Goals, non-goals, anti-goals

- Goals: the demo's look in the app's style; exact numbers next to the leaves; works on phones.
- Non-goals: no new tables or migrations; no CSV of this page (CSV export exists); no Autumn header sky (a
  separate idea, later); runway, business vs personal (F16) and advance tax (F21) stay out.
- Anti-goals: red for good months; a page that loads slowly (one request, aggregated on the server);
  showing it on moods the owner didn't choose.

## Left to the builder

Exact SVG coordinates, colours of the dry leaf in each theme, chart sizing, and copy of empty and error states
beyond the lines above.
