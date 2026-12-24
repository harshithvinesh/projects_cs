# PRD: Personal Finance Dashboard (expense-tracker)

> Status: **Draft v1, waiting for approval.** DESIGN, ARCHITECTURE, DATABASE, API and AGENTS docs follow after this is approved.

## 1. Problem

I work as a consultant and get paid per client. My money is spread across SBI (UPI and card), cash, and a trading account. Right now I can't easily answer:

- How much did I earn today, this week or this month, and from how many clients?
- How much of that did I spend, and on what?
- What did I actually buy recently?
- Am I up or down on trading?

Typing every transaction by hand doesn't last, so the app has to **pull data in automatically** (SBI SMS alerts, statements, receipt photos) and let AI do the sorting.

## 2. Users and roles

| Role | Who | Notes |
|---|---|---|
| **Owner (MVP)** | Me | One account, all features |
| **User (Later)** | Other freelancers and consultants who sign up, and (decided Dec 2026) students and salaried employees, e.g. a family member in a government job or a friend starting a first job | Same features. Each person sees **only their own data** |
| Admin | None | Not needed. ASSUMPTION: no admin panel in year one |

## 3. As built (verified from code, Dec 2026)

| Area | What exists | Where |
|---|---|---|
| Auth | Clerk (`@clerk/react` + `@clerk/express`) for login, sign-up, email verification, password reset and Google social login; links/creates `User` in PostgreSQL via `clerkUserId`; shared demo keeps a read-only `httpOnly` cookie (`POST /api/auth/demo`); `CLERK_SECRET_KEY` and `JWT_SECRET` required | `backend/src/modules/auth/`, `backend/src/middleware/auth.js`, `frontend/src/features/auth/` |
| Transactions, categories | CRUD with filters, search and cursor pagination; default categories per user; the biggest expense since Monday (India time, refunds left out) gets a highlighter swipe in the mood's tint and a "biggest this week" note in Transactions and Recent purchases (just there with effects off or reduced motion; `components/ui/Highlight.jsx`, `lib/highlight.js`); deleting tears the row out into a paper ball, with 5 s to Undo before the delete is sent (just goes with effects off or reduced motion) | `backend/src/modules/transactions/`, `categories/`, `frontend/src/lib/tearOut.js` |
| Invoices (F20) | On a client, *Make an invoice* ticks their unpaid sessions (up to 20) and previews an A4 page in the current mood with a UPI QR code for the exact amount after TDS. Then share the PDF (phone) or save it, copy the message, and *Mark paid* marks all its sessions paid with their income (undo). Cancelling frees the sessions. Paid and cancelled ones carry a stamp and no QR code. What a sent invoice says is a copy, and its sessions' fee, TDS and date are locked. The UPI ID is typed once (the dialog or Settings → *Getting paid*). In the CSV export | `backend/src/modules/invoices/`, `frontend/src/features/invoices/`, `frontend/src/lib/invoicePage.js`, `invoicePdf.js` |
| Clients and consultations | CRUD; a PAID session creates its linked income transaction | `backend/src/modules/clients/` |
| Dashboard API | Summary, 1–24 month trend, latest purchase, recent purchases with sparklines | `backend/src/modules/dashboard/` |
| TDS on income (F13) | TDS rate per client (default 10%), TDS per session (prefilled, editable); a paid session's income is fee − TDS; *TDS this FY* widget with a link to the income-tax portal; TDS in CSV export | `backend/src/modules/clients/`, `frontend/src/features/dashboard/TdsCard.jsx` |
| Editable Overview (F29) | Edit layout: drag, resize, add/remove widgets (plus Top categories and vs a year ago); layout saved per account via `/api/dashboard/layout` (demo: this tab only); water effect in edit mode | `frontend/src/features/dashboard/board/`, `backend/src/modules/dashboard/` |
| Roles (F31) | *Who are you?*: student, freelancer, salaried, investor, several allowed; the first step after register (before the mood), a one-time prompt, and Settings → *Who you are*. Without the freelancer role the Clients page, Session in Add, *You're owed*, client numbers and the *Getting paid* setting are out of the way, and an Overview that was never arranged starts without *Target* and *TDS this FY*. Three switches in Settings turn Clients, Target and TDS on or off whatever the role. Picking student or salaried adds the *Pocket money* or *Salary* income category. Nothing is deleted, `/clients` still opens, and someone who already has clients keeps seeing them (demo: this tab only) | `backend/src/modules/auth/`, `frontend/src/features/roles/`, `frontend/src/app/useRoles.js`, `frontend/src/lib/roles.js` |
| Business vs personal (F16) | *What your work made* on the Overview for freelancers: profit and two bags of what you bought; Work / Personal in the Add form, on each transaction and in *Sort expenses*; a switch in Settings; in the CSV export | `backend/src/lib/work.js`, `backend/src/modules/dashboard/`, `frontend/src/features/dashboard/WorkCard.jsx`, `WorkArt.jsx`, `frontend/src/features/transactions/SideSwitch.jsx` |
| Loans and EMIs (F32) | *Your loans* on the Overview once one is added (Due & owed → + → *Add a loan*): six drawings to pick from, the bank's own EMI if it differs, EMIs already paid, every month in a table, paying extra as a what-if; paying the EMI there or under *You pay* is the same bill; in the CSV export | `backend/src/modules/loans/`, `backend/src/lib/loan.js`, `frontend/src/features/dashboard/LoansCard.jsx`, `LoanForm.jsx`, `LoanArt.jsx`, `loanScenes.jsx` |
| Trades (F10, typed by hand) | A *Trades* page in the navigation for the Investor role (or no role): a fruit tree of what you hold (bigger = worth more, coloured in = up, one fruit per kind) and a basket of what you sold, worth now, put in, up or down, profit booked this FY and in all, what the money is in, the holdings and every trade. Buys and sales are typed, with charges; so is today's price. Profit is first in, first out. Trades never create transactions; in the CSV export | `backend/src/modules/trades/`, `backend/src/lib/trades.js`, `frontend/src/features/trades/`, `frontend/src/lib/trades.js` |
| Mood themes (F30) | Seven moods saved on the account (`PATCH /api/auth/preferences`); step 2 of register, a one-time prompt for older accounts, Settings → *Look and feel* with an effects switch; tint on five accents with no flash on load; a short weather effect on app open and after creating or marking paid (demo: this tab only) | `frontend/src/features/mood/`, `frontend/src/lib/moods.js`, `moodFx.js`, `celebrate.js`, `backend/src/modules/auth/` |
| Summer sky (F30, Sunny) | On the Sunny mood, a flat hand-drawn sun with breathing rays sits at one spot in the free space beside the Overview's welcome text, with an ink cloud (chalk on dark, paper on light) over its lower left, a smaller one to its right, and by day three small marker-drawn birds flapping in place beside it. India time sets its look (deeper and dimmer from 16:30) and a moon in its real phase takes the same spot from 18:30 to 06:00. It never reacts to money. Edit layout water glints gold by day and silver at night. Still with effects off or reduced motion | `frontend/src/features/mood/SummerSky.jsx`, `sky.css`, `frontend/src/lib/sky.js`, `skyClock.js`, `frontend/src/features/dashboard/board/water.js` |
| Rainy sky (F30, Rainy) | On the Rainy mood, an ink-drawn group beside the Overview's welcome text (chalk on dark, paper and ink on light) works as a **budget gauge** in four steps, from committed ÷ budget (spent + bills still due this month): an ink sun under 60%, a huge cloud over the sun from 60%, drizzle from 80%, a thunderstorm (darker clouds, heavier slanted rain, a flashing bolt) over 100%. With no budget it uses spent ÷ earned. A bill past due or a session unpaid over 7 days also brings the storm. It follows the budget slider live while editing. Edit layout water gets rain drops only on rain and storm. Still with effects off or reduced motion | `frontend/src/features/mood/RainySky.jsx`, `InkSun.jsx`, `rain.css`, `useSkyArea.js`, `frontend/src/lib/inkCloud.js`, `budget.js`, `storm.js`, `frontend/src/features/dashboard/useWeather.js` |
| Spring sky (F30, Spring) | On the Spring mood, an ink blossom branch reaches in from the top right beside the Overview's welcome text and works as a **savings gauge** from saved ÷ earned this month: bare when spending beats earnings, buds under 10%, blossoms opening one by one from 10%, full bloom with falling petals and a small butterfly from 25%. Sways slightly. Still with effects off or reduced motion | `frontend/src/features/mood/SpringSky.jsx`, `spring.css`, `frontend/src/lib/bloom.js` |
| Classic window (F30, Classic) | On the Classic mood, an ink window beside the Overview's welcome text brings the three skies together in ink and paper only: the light outside follows India time (sun crossing by day, smaller from 16:30, the moon in its real phase with stars from 18:30), the weather follows the budget (clear, cloud, rain with drops on the glass, storm with a red bolt), and a plant on the sill grows with saved ÷ earned (bare stick, bud, flowers opening, full bloom). Curtain and plant sway slightly. Still with effects off or reduced motion | `frontend/src/features/mood/ClassicSky.jsx`, `classic.css`, `frontend/src/lib/classicWindow.js` |
| Night owl sky (F30, Night owl) | On the Night owl mood, an ink owl on a branch beside the Overview's welcome text keeps watch over **late-night buys** (22:00–04:00 India time, last 30 days): each is a moth round a paper lantern, up to six, and the owl goes from content to watching, wide-eyed and puffed up as they add up; a buy tonight gets a soft "hoo hoo". By night the moon in its real phase, stars and the lantern lit in Night owl's tint; by day the owl sleeps and the moths rest on the branch. Never shows an amount. Still with effects off or reduced motion | `frontend/src/features/mood/NightOwlSky.jsx`, `night.css`, `frontend/src/lib/nightOwl.js` |
| Autumn sky (F30, Autumn) | On the Autumn mood, a lo-fi exam-season **study desk** beside the Overview's welcome text: a window with an autumn tree dropping leaves, a lamp, a beanie cat asleep on the textbooks, and an iced latte whose level is the **budget left** this month (from committed ÷ budget, following the budget slider live; full with no budget), with a line from "locked in. latte's still full" to "budget's out. library water it is". A sticky note shows the next open to-do due within 14 days ("plan ur week" with none). A tap takes a sip. Never shows an amount. Still with effects off or reduced motion | `frontend/src/features/mood/AutumnSky.jsx`, `autumn.css`, `frontend/src/lib/studyDesk.js` |
| Winter sky (F30, Winter) | On the Winter mood, an **aurora camp** beside the Overview's welcome text: a tent and a stargazer under northern lights that grow stronger with saved ÷ earned this month (faint glow under 10%, glowing from 10%, "main character sky rn" from 25%); clouds cover them when spending beats earnings. A tap sends a shooting star and a wish. Never shows an amount. Still with effects off or reduced motion | `frontend/src/features/mood/WinterSky.jsx`, `winter.css`, `frontend/src/lib/aurora.js` |
| Season page switch (F30, every mood) | Switching pages from the top nav or the phone tab bar plays the mood's sweep over the page area: a rain curtain (Rainy), a sun burst from the tapped tab (Sunny; from 18:30 to 06:00 the sky's moon grows over the page as its crescent thins to a new moon, then shrinks back), a petal gust (Spring), a leaf gust (Autumn), frost from the corners (Winter), nightfall with stars and moon (Night owl), an ink blot (Classic). The pages sit in the floating bar (see Navigation); its tint marker (ink on Classic) stretches to the new tab with the mood's mark inside, with a small extra per mood (a drop, rays, petals, a leaf, frost, stars). Plain switch with effects off or reduced motion. Rows on Transactions and the Clients list get the welcome page's tide on hover or keyboard focus, rolling in from the left in the mood's tint: the row turns light, its title flips, and the season is drawn faintly in ink (rain, a small sun, petals, leaves, frost, stars and a moon; nothing on Classic); it rolls back out on leave. Phones show it only for keyboard focus; with effects off or reduced motion the row just turns to the tint. Transactions with no category show *Uncategorised*. The bits painted in the tint get a seasonal touch too: on hover or keyboard focus a dark tide rolls into the Add and Add expense buttons and the active period chip, the text takes the tint and the + turns into the season (a drop, a sun, a flower, a leaf, a snowflake, a crescent moon, an ink blot); the budget bar's spent liquid carries a slow season detail (drops and ripples, a sun glint, floating petals or leaves, frost, stars, an ink wave; the red over-budget part stays plain); hovering the Saved card drops a coin into the piggy bank and brings the season in faint ink (a rising sun, rain, a flower opening, falling leaves, snow, moon and stars, spreading ink). Behind the client card a faint ink scene follows how that client is doing on payments, never an amount: calm when all is paid, the weather comes in while a session is unpaid, the worst of it once one is unpaid over 7 days (drizzle to storm with a red bolt, sun and birds to clouded over, petals to one dry leaf, a few leaves to a gust, light snow to blizzard, stars to clouded over, ruled paper to spreading ink drops). Still with effects off or reduced motion | `frontend/src/lib/pageWipe.js`, `frontend/src/features/mood/useSeasonNav.js`, `frontend/src/components/layout/AppShell.jsx`, `AppShell.css`, `frontend/src/components/ui/RowTide.jsx`, `frontend/src/features/mood/ClientSky.jsx`, `clientSky.css`, `frontend/src/lib/clientWeather.js`, `frontend/src/features/mood/TintMoments.jsx`, `tintMoments.css` |
| Analytics page (F30, every mood) | An *Analytics* item after Clients (also on the phone tab bar) opens **Your year** on every mood. Its top card is a seasonal hobby, one piece per month from % of earnings kept (full at 40%): Autumn pressed leaves (below), Rainy paper boats (capsized when overspent), Sunny sea glass filling jars on wooden shelves (a cracked empty jar when overspent, corked empty jars for later months), Spring seedlings in an egg-carton seed starter, Winter a knitted scarf on a graph-paper pattern card with a row counter, Night owl stars on a planisphere wheel joined up to this month, Classic stamps on a tilted album page with binder holes and mounting strips (demos `docs/design/mood-demos/analytics-hobbies.html`, `hobby-holders.html`). On Autumn it is the Indian financial year (April–March), this FY or last FY. A pressed-leaf notebook shows each month's % of earnings kept (leaf coloured in up to 40%, dry and cracked when spending beat earnings, this month hanging from tape, later months empty slots); tapping a leaf shows that month's earned, spent, kept and top category. Under it: Earned · Spent · Kept · Best month, earned vs spent bars with a % kept line, top 5 categories against the same months last FY, earnings by client (a note at 35% or more from one client), a weekday × time heatmap and TDS with the portal link. One request, `GET /api/dashboard/year`. *Earned vs spent* here and on the Overview is drawn by a pen on first show (bars scribbled in, lines inked; a red wavy line under an overspent month, a ring round the best month); just there with effects off or reduced motion. The first Overview of a new month opens on last month as a closed notebook page with a short recap (earned, spent, % kept, top categories, sessions, a handwritten line) that you turn over by dragging, tapping or a button to reach the new month's page (once per month per account on the device, and again any time from a *last month's page* button beside Edit layout; a plain fade with effects off or reduced motion). The Overview's *Earned · Spent · Saved* amounts roll like an odometer when they change (switching period or a new entry), digit by digit, with the change rising small beside them; they simply change with effects off or reduced motion. Still with effects off or reduced motion | `frontend/src/features/dashboard/MonthPageTurn.jsx`, `frontend/src/lib/pageTurn.js`, `frontend/src/components/ui/Odometer.jsx`, `frontend/src/lib/odometer.js`, `frontend/src/features/analytics/` (`HobbyBook.jsx`, `hobbyArt.js`), `frontend/src/lib/analytics.js`, `backend/src/modules/dashboard/` |
| Monthly budget (part of F11) | One total budget per month that carries forward until changed, or a different amount for one month only; history per month; `GET/PUT/DELETE /api/budgets`; in the CSV export. A full-width *Budget* card at the top of the Overview: a liquid bar (spent, bills still due, anything over), % and amount left (over budget, a red pen strikes through *₹0 left* and writes *over by ₹X* in the margin), Spent · Bills still due · Earned · Fixed costs, top categories, the last 6 months; an inline editor with a slider (demo: this tab only) | `backend/src/modules/budgets/`, `frontend/src/features/dashboard/BudgetCard.jsx`, `useBudget.js`, `frontend/src/lib/budget.js` |
| Income target (F34) | A monthly **keep after tax** target that carries forward like the budget, or one month only; `GET/PUT/DELETE /api/income-targets`; in the CSV export. A full-width *Target* card under the Budget card: billed this month (paid and unpaid sessions; cancelled never count) against the billing needed to keep the target, on pace or behind for today's date, "about N more sessions at your average fee" (last 90 days), received, still owed and estimated tax, with "how this is worked out" and the income-tax portal link; an editor with a slider and live preview (demo: this tab only). Tax: new regime, presumptive income (50% of receipts), rebate, marginal relief and 4% cess, spread over the whole FY; no estimate above ₹75 L of receipts or into surcharge. Rates are FY 2025-26 (officially confirmed) until FY 2026-27's are added | `backend/src/lib/tax.js`, `backend/src/modules/targets/`, `GET /api/dashboard/target`, `frontend/src/features/dashboard/TargetCard.jsx`, `useTarget.js` |
| Planned buys (F35) | *Saving for*: bigger buys with a price and a buy-by month, saved up month by month. This month's set-aside is what's left ÷ months left (up to the rupee); the owner ticks it once the money is really moved (amount editable, undo), so a skipped month makes the rest bigger. The Budget card counts this month's set-asides as committed (a *Set aside* line), and *Bought* records one expense at the price paid while giving back what earlier months set aside, so nothing is counted twice; undo removes it. Each item has the mood's jar, filling with the season as set-asides are ticked (coins, rain water, sea glass, seeds and a sprout, leaves, snow, fireflies) and pouring out on *Bought*; still with effects off or reduced motion. Up to 20 open items, ₹1 crore each, 5 years ahead. `GET/POST/PATCH/DELETE /api/planned-buys`; in the CSV export (demo: read-only) | `backend/src/lib/plannedBuys.js`, `backend/src/modules/plannedBuys/`, `frontend/src/features/dashboard/SavingForCard.jsx`, `SeasonJar.jsx`, `usePlannedBuys.js`, `frontend/src/lib/seasonJar.js`, `frontend/src/lib/budget.js` |
| Installable app (F24, install part) | Installs from Chrome on Android as an app with the Notebook icon (ruled paper, ink *K*, blue margin line); opens full screen on the Overview; long-press shortcuts *Add expense* and *Add session* open Quick add; Settings → *Install the app* (a button when Chrome offers it, "Installed" inside the app, otherwise how to install from the ⋮ menu). No service worker and nothing stored on the phone. Spec: `docs/superpowers/specs/2026-12-10-installable-app-design.md` | `frontend/public/manifest.webmanifest`, `frontend/public/icons/`, `frontend/src/lib/install.js`, `shortcuts.js`, `docs/design/app-icon.html` |
| Navigation | **Computers and tablets:** a floating bar at the top with Overview, Transactions, Clients, Trades, Analytics, **+** and a menu button; the open page has a tint marker with the mood's mark that stretches like a drop between tabs. Pointing at a page grows the bar (with a small bounce, the mood's tint running just ahead) into a quick look: Overview the budget left with a liquid bar, Transactions the last three, Clients who still owes and how late, Trades what it's worth and the three biggest, Analytics % kept per month this FY; clicking it opens the page. **+** grows into Expense · Income · Session. The menu grows into the pages in large serif italics, each with a note (left this month, the latest entry, owed, % kept) and a pen underline in the tint, then profile, Settings, hide amounts, light/dark and log out; the page behind dims. Scrolling down shrinks it to the current page and **+**. Esc, a click outside or leaving closes it. **Phones:** a floating pill with the same pages either side of **+** and a tint marker; shrinks to icons while scrolling down; hold **+** for Expense · Income · Session, hold a page for its quick look, and the menu button at the top grows the pill upward into the same menu. Still with reduced motion. Demo `docs/design/mood-demos/nav-blend.html` | `frontend/src/components/layout/NavIsland.jsx`, `NavPanels.jsx`, `NavIsland.css`, `TabBar.jsx`, `TabBar.css`, `useCompact.js`, `frontend/src/lib/tabBar.js` |
| Export and delete account (F12) | One CSV per kind of record; deleting needs the account email typed exactly, removes everything by cascade, then deletes the Clerk user and signs out (a failed Clerk delete is logged anonymously); the demo account can't be deleted | `backend/src/modules/account/`, `frontend/src/features/settings/` |
| Bills and to-dos (F18, F19) | Bills with a paid switch (paying creates the expense; monthly bills roll forward; undo), a small to-do list; both on the Overview. Sessions still owed are written in grey pencil; marking one paid inks the name over with a pen first. Marking a bill or a session paid brings a rubber stamp down on the row that leaves a PAID print in the mood's tint (no pen and just the print with effects off or reduced motion) | `backend/src/modules/bills/`, `tasks/`, `frontend/src/components/ui/PaidStamp.jsx`, `PencilInk.jsx` |
| Welcome page | A notebook page that becomes a sea you can drop made-up rupees into, then a chart as you scroll; six folded pages showing what the app does today; what's coming next and a closing call to sign up. A still version with reduced motion. Details in DESIGN.md | `frontend/src/features/welcome/` |
| Frontend | Welcome, Login, Register, Dashboard on real data, Quick add (expense / session; saving prints a small receipt out of the nav that tears off into Transactions or Clients, not with effects off or reduced motion), Profile, Settings (export, delete account) | `frontend/src/features/*`, `frontend/src/lib/receipt.js` |
| Tests | Vitest + Supertest, including user isolation | `backend/tests/`, `backend/src/modules/*/*.test.js` |
| Local run | Docker Compose: PostgreSQL 16, backend on :4000, frontend on :5173 | `docker-compose.yml` |

**Gaps:** no data import (statement, SMS, receipt), no AI, no Inbox screen, and Settings has only export and account deletion so far (categories and SMS setup come with F9), and F14, F15, F17, F21–F28 below (F10 typed by hand, F13, F16, F18, F19, F20, F29, F30, F31, F32, F33, F34, F35 and the monthly budget part of F11 are built). The `transfer` type exists but nothing detects self-transfers yet.

## 4. Main user journeys

```mermaid
flowchart LR
  A[Sign up / log in] --> B[Dashboard]
  S[SBI SMS on Android] -->|auto-forward| I[Import inbox]
  U[Upload SBI statement] --> I
  R[Snap receipt] --> I
  Q[Type: spent 250 lunch] --> I
  I -->|AI suggests category| C{Looks right?}
  C -->|Confirm / edit| T[(Transactions)]
  C -->|Duplicate| X[Skip]
  T --> B
  B --> D[Drill into clients / purchases / trading]
```

1. **Daily check:** open the dashboard → see today's earnings, spending and the latest purchase.
2. **Log a consultation:** add a client and session → amount paid → it shows in the earnings chart.
3. **Auto-capture spending:** an SBI debit SMS arrives → it's forwarded to the app → AI turns it into a transaction → it waits in the **Import inbox** until I confirm it.
4. **Monthly catch-up:** upload the SBI statement → AI sorts every line → I check the ones it wasn't sure about → anything already imported is skipped.
5. **What did I buy:** photograph a receipt → AI pulls out each item and price → they appear under "Recent purchases".

## 5. User stories (MVP)

- As the owner, I record **income from a client consultation** (client, date, amount, paid/unpaid) so I can track what I earn.
- As the owner, I record **expenses** with a category, and see **% of today's earnings spent**.
- As the owner, I see a **dashboard** with profile, 4 headline stats, a clients-vs-earnings chart, my latest purchase and recent purchases.
- As the owner, I **type a sentence** ("paid 1200 rent", "got 3000 from Ravi for consult") and AI fills in the transaction for me to confirm.
- As the owner, I **upload a receipt photo** and get the items saved.
- As the owner, I **upload an SBI statement** (CSV/XLS/PDF) and get its transactions imported without duplicates.
- As the owner, my **SBI SMS alerts** are imported automatically from my Android phone.
- As any user, my data is private to me, and I can **export or delete** it.

## 6. Requirements

### Functional
| # | Requirement | MVP |
|---|---|---|
| F1 | Auth: register, log in, log out, edit profile with avatar | ✅ |
| F2 | Transactions: income / expense / transfer, amount in **₹ (stored in paise)**, category, date, note, source | ✅ |
| F3 | Clients and consultations: name, session date, fee, paid status | ✅ |
| F4 | Categories: defaults (Food, Rent, Travel, Bills, Shopping, Health, Investment…) plus your own | ✅ |
| F5 | Dashboard (layout in §7) with a date-range filter: today / week / month / custom | ✅ |
| F6 | AI quick-add from text, always confirmed by me before saving | ✅ |
| F7 | Receipt photo → list of items | ✅ |
| F8 | SBI statement upload → transactions, with duplicates removed | ✅ |
| F9 | SBI SMS auto-import through an Android forwarder → Import inbox | ✅ (after F8) |
| F10 | **Trades:** buys and sales of shares, funds and gold, what you hold, and the profit, booked and not. **DECIDED (24 Dec 2026):** typed by hand, both booked profit and what it's worth now on one page, a new Investor role (F31), and free. No live prices, tax split, dividends, short selling or advice. Broker statement import stays Later, and so does a paid plan (to learn billing) | ✅ typed by hand · import Later |
| F11 | Budgets and alerts ("food is over budget"). **Monthly budget** (one total, carried forward, one-off months, history; drives the Rainy sky) is built. Spec: `docs/superpowers/specs/2026-12-05-budget-weather-design.md`. Per-category budgets and alerts stay Later | ✅ monthly budget · Later for the rest |
| F12 | Data export as CSV, and account deletion | ✅ (before public launch) |

#### Added Dec 2026: consultant and India features

*Getting the numbers right*
| # | Requirement | MVP |
|---|---|---|
| F13 | **TDS on income:** a consultation records fee, TDS deducted (default 10%, section 194J, editable per client) and amount received. Year-end view to check against Form 26AS / AIS | ✅ |
| F14 | **Indian financial year:** yearly views and totals run April–March (FY 2026–27), not calendar years | ✅ |
| F15 | **Self-transfers and refunds:** moving money between my own accounts is a `TRANSFER` and never counts as earned or spent; refunds reduce spending instead of counting as income. Detected on import, editable | ✅ (with F8/F9) |
| F16 | **Business vs personal:** every transaction is work or personal: its category's side, unless you change that one. Profit = work income − work costs, so a salary or pocket money isn't in it. A freelancer feature (see F31). **DECIDED (23 Dec 2026):** what you had stays personal; three work categories are added (Software & hosting, Equipment, Client travel) | ✅ |

*Consultant workflow*
| # | Requirement | MVP |
|---|---|---|
| F17 | **Auto-match payments:** an incoming credit (SMS or statement) that fits an unpaid consultation by amount (fee or fee − TDS) and client name is suggested as "Mark this session paid?" in the Import inbox | ✅ (with F9) |
| F18 | **Due & owed:** *You pay*: bills with a due date or monthly repeat (rent, recharge), marked paid by a switch. *You're owed*: unpaid consultations with days late and a Remind action (copies a ready message for WhatsApp) | ✅ |
| F19 | **To do:** a small checklist on the dashboard (title, optional client, optional due date, done). Deliberately small: no boards, statuses or tags | ✅ |
| F20 | **Invoices:** create a PDF invoice from consultations, with a UPI QR code (`upi://pay` link), share on WhatsApp. **DECIDED (23 Dec 2026):** the *Season* look (the mood's marks hang from the top); the QR amount is after TDS; numbers count up per financial year (2026-27/001) and restart each April; no GST lines yet; a sent invoice never changes, so a mistake is cancelled and made again, and its number stays used | ✅ |
| F21 | **Advance tax helper:** reminders for 15 Jun / 15 Sep / 15 Dec / 15 Mar and an estimate under section 44ADA (50% of receipts as income). An estimate only, not tax advice | After MVP |

*Insight and safety*
| # | Requirement | MVP |
|---|---|---|
| F22 | **When you spend:** heatmap of spending by time of day × weekday, filterable by category, with a one-line insight. A *Month* view (the default) shows this month day by day: shaded by how much went out, and a small doodle in the mood's shape (a drop, a sun, a flower, a leaf, a snowflake, a moon, a star) on each day nothing was spent, with no-spend days side by side in a week linked by a chain and a line counting them (`NoSpendMonth.jsx`, `lib/noSpend.js`) | ✅ |
| F23 | **Months of runway:** savings ÷ average monthly spend over the last 3 months | ✅ |
| F24 | **Installable app (PWA) + Android share target:** add to home screen; share an SMS text or a receipt photo from any app straight into the Import inbox | ✅ install built · share target with F7/F9 |
| F25 | **Hide amounts:** one tap blurs all ₹ values (remembered on the device). Hiding spills ink over the figures on screen as the blur goes on; showing wipes it off with one cloth stroke (`frontend/src/lib/inkSpill.js`; just the blur with effects off or reduced motion) | ✅ |
| F26 | Recurring payment detection (suggests bills for F18 from past transactions) | Later |
| F27 | Push notifications for bills due, late clients and tax dates; app lock (PIN / fingerprint) | Later |
| F28 | Cash wallet (ATM withdrawals → cash balance) and reimbursable client expenses added to invoices | Later |
| F29 | **Editable Overview:** *Edit layout* lets each account move, resize, add and remove widgets on a 12-column grid (reorder on phones and tablets); saved on the account; intro-water effect while editing. Spec: `docs/superpowers/specs/2026-12-04-editable-overview-design.md` | ✅ |
| F30 | **Mood themes:** "What kind of person are you?" at signup (and once for older accounts, and any time in Settings): Rainy, Sunny, Spring, Autumn, Winter, Night owl or Classic. The mood tints five accents and plays a short weather effect when the app opens and after adding something (off switch; never with reduced motion). Saved on the account. Spec: `docs/superpowers/specs/2026-12-04-mood-themes-design.md` The Sunny mood also has an always-on sky behind the Overview header (the one exception to effects playing only at moments). Spec: `docs/superpowers/specs/2026-12-05-summer-sky-design.md`. The Spring mood has a savings-gauge blossom branch there. Spec: `docs/superpowers/specs/2026-12-05-spring-sky-design.md`. The Classic mood has a window there that brings the three together. Spec: `docs/superpowers/specs/2026-12-05-classic-window-design.md`. The Night owl mood has an owl keeping watch over late-night buys. Spec: `docs/superpowers/specs/2026-12-06-night-owl-design.md`. The Autumn mood has its own Analytics page ("Your year" as pressed leaves). Spec: `docs/superpowers/specs/2026-12-06-autumn-analytics-design.md`. The Autumn mood has a study desk whose iced latte is the budget left, and the Winter mood an aurora camp whose northern lights are the month's savings. Spec: `docs/superpowers/specs/2026-12-06-autumn-winter-skies-design.md` | ✅ |
| F31 | **Roles** ("Who are you?"): student, salaried employee, freelancer, investor; several allowed. A role turns on the features that fit it at the start, without locking anything. **DECIDED (23 Dec 2026):** everyone starts with budget, spending, bills, subscriptions, Saving for and to-dos; freelancers also with clients, sessions, invoices, income target and TDS; investors (added 24 Dec 2026) with the Trades page. Skip (no role) shows everything. Accounts from before count as freelancers. Later: a salary added by itself every month | ✅ |
| F32 | **Loans and EMIs:** what you're buying on EMI, how much of it is yours, what's left, the interest so far and to come. **DECIDED (23 Dec 2026):** the full month-by-month table, not only reminders. The EMI is a F18 bill, so it is due, paid and undone like one. *What if I pay extra?* is only a calculator. The card shows once there is a loan, for every role, and draws the thing itself, inked in as it is paid off, with the mood's season behind it (F30). Left out: changing rates, late fees, money lent to friends | ✅ |
| F34 | **Income target:** set what you want to keep after tax each month; the Overview shows billed against billing needed, pace, and how many more sessions that takes at your average fee. An estimate only, not tax advice. Spec: `docs/superpowers/specs/2026-12-10-income-target-design.md` | ✅ |
| F35 | **Planned buys (Saving for):** plan bigger buys without blowing the budget: a price and buy-by month, a monthly set-aside the owner confirms, counted as committed on the Budget card; *Bought* records the expense once. Spec: `docs/superpowers/specs/2026-12-10-planned-buys-design.md` | ✅ |
| F33 | **Subscriptions:** what renews every month or year (OTT, phone, cloud) with its monthly and yearly total. **DECIDED (22 Dec 2026):** a subscription is a F18 bill with a mark, and bills got a yearly repeat; it can be turned off (not due, not in the budget) and on again. Turning it off here doesn't cancel it with the company, and the card says so. The card's drawing follows the mood (F30): taps, lollies, flowers, twigs, snowmen, lamps or plugs | ✅ |

### Non-functional
- **Privacy:** every query is filtered by the logged-in user. No bank login or credentials are ever stored. Uploaded files are deleted once they've been processed.
- **Security:** a strong JWT secret, CORS limited to the frontend's address, input checked on every route, rate limits on login and AI routes, HTTPS only.
- **Reliability:** every import step can be re-run safely (each transaction gets a fingerprint for duplicate checks). AI never saves anything without my confirmation.
- **Cost:** AI is used only for importing and parsing, never on page load. Target: under ₹500 a month for personal use.
- **Performance:** the dashboard loads in under 1.5 s on 4G with about 5,000 transactions.
- **Mobile first:** usable on an Android phone browser, since most capture happens there.

## 7. Screens

Visual style: **Lab notebook** (dark editorial; see `docs/design/style-directions.html`, plates 01 and 02, and DESIGN.md).

| Screen | Contents |
|---|---|
| **Overview (dashboard)** | **Top:** welcome + name with a tear-off day calendar beside it (today's date; the first Overview of a new day opens on yesterday's sheet, writes what went out on it, "−₹2,449" or "no spend ✓", and tears it off; once a day per account on the device, demo per tab; just today with effects off or reduced motion; `DayCalendar.jsx`) + clients/sessions count (the sessions also drawn as tally marks, four down and the fifth across, up to 25 then "+N"; a session logged while the Overview is open adds its stroke with a pen in the mood's tint, still with effects off or reduced motion; `TallyMarks.jsx`), then the full-width *Budget* card (this month against the budget) and *Target* card (F34: billed against what's needed to keep the target, sessions to go) and *Saving for* (F35: bigger buys saved up month by month), then 3 stat cards *Earned · Spent · Saved* (Saved highlighted, with runway). **Filters:** All / Earnings / Spending / Clients, period, download. **Row:** *Earned vs spent* bars (monthly / FY), *When you spend* heatmap (F22), *Due & owed* (F18). **Below:** small *To do* list (F19), *Latest purchase* (with a taped-on instant photo: the category drawn in ink on a soft film colour and the date under it; a purchase this device hasn't shown yet develops from dark grey over about 4 s, just there with effects off or reduced motion; `InstantPhoto.jsx`) and *Recent purchases*. **Edit layout** (F29) turns everything below the filters into widgets each account can arrange |
| Transactions | Filterable list with add, edit and delete |
| Clients | Client list → sessions and earnings for each |
| Trades | What you hold as a fruit tree, what it's worth, booked profit, what the money is in, holdings (tap one to set its price, buy more or sell) and every trade |
| Import inbox | Items waiting for review from SMS, statements and receipts, with a confidence badge; confirm, edit or skip |
| Add (quick) | Text box + receipt upload + manual form |
| Analytics | "Your year": a seasonal hobby per mood (pressed leaves on Autumn) showing % kept per month with a month panel, year totals (Earned, Spent, Kept, Best month), earned vs spent bars, where it went vs last FY, earnings by client, when you spend heatmap, TDS; this FY / last FY |
| Settings | Profile, categories, SMS forwarding setup and token, export, delete account |
| Auth | Welcome, Login, Register (already exist) |

**States every screen needs:** loading (skeletons), empty (first-run hint), error (retry), and offline (shows the last loaded data, read-only).

## 8. Data (summary; details in DATABASE.md)

User · Client · Consultation · Transaction · Category · PurchaseItem · ImportJob · ImportItem, plus **Bill** (F18), **Task** (F19), **Budget** (monthly budget, part of F11) **IncomeTarget** (F34), **PlannedBuy** with **SetAside** (F35), **Invoice** (F20), and **Holding** with **Trade** (F10).
New fields: Consultation `tdsPaise` (received = fee − TDS, worked out, not stored); Client `tdsRateBp`; Category and Transaction `business` (F16) and `isRefund` (F15).
**Sensitive:** amounts, merchant names, last 4 digits of the account number (from SMS), receipt images. The full account number, OTPs and balances are **never** stored.

## 9. Integrations

| Integration | How | Notes |
|---|---|---|
| **Clerk** | Hosted authentication (`@clerk/react` + `@clerk/express`) | Holds users' emails, sign-in credentials and Clerk user IDs; Free plan covers email/password, verification, reset and Google OAuth (Pro plan needed for production MFA and passkeys) |
| **SBI SMS** | Android forwarding app (e.g. an open-source SMS forwarder, or MacroDroid/Tasker) filtered to SBI sender IDs → `POST /ingest/sms` with a personal ingest token | DECISION NEEDED: which forwarder app. Building our own Android app is "Later" (Google Play restricts SMS-reading permissions) |
| **SBI statement** | Upload from YONO or net banking export | ASSUMPTION: CSV/XLS first; password-protected PDF later |
| **Claude API** | Text → transaction; receipt image → items; categorizing unclear statement lines | Structured JSON output. Low-cost model by default |
| Account Aggregator (RBI AA) | Not used | Needs a regulated partner; out of scope |
| Broker (Zerodha etc.) | Statement upload | Later. Tracking only, no trading or advice |

## 10. MVP vs later

**MVP (resume-ready):** F1–F9, F12, F13–F19, F22–F25, F29, F30, security fixes, the dashboard on real data, deployed (Vercel + Render + Neon/Supabase PostgreSQL), basic tests.
**After MVP:** F20 invoices with UPI QR (built), F21 advance tax helper.
**Later:** broker statement import for trades, a paid plan, per-category budgets and alerts, F26–F28, savings goals, a monthly recap, GST threshold meter (registration above ₹20L of services), more bank or card accounts, a native Android app, Account Aggregator, multiple currencies, shared or family accounts.
**Out of scope:** making payments, giving investment advice, storing bank logins.

## 11. Success criteria

- I use it daily for 30 days, and at least 80% of my spending arrives through SMS or statements without me typing it.
- AI picks the right category at least 85% of the time (measured on my confirms vs. edits).
- Zero cross-user data leaks (an automated test checks it).
- Live public URL, a README with architecture diagrams, and a demo account with seed data for recruiters.

## 12. Open items

- **DECISION NEEDED:** which Android SMS forwarder (tested on your phone) or a small custom app later. The PWA share target (F24) covers manual sharing either way, so automatic forwarding can wait if no forwarder works well.
- **ASSUMPTION:** default TDS rate 10% (194J) for business clients, 0% for individuals; set per client.
- **ASSUMPTION:** F21 shows estimates only and links to the official income-tax portal; it never files or pays anything.
- **DECIDED (Dec 2026):** moved from MongoDB to **PostgreSQL 16**, for foreign keys, real unique and CHECK constraints, and SQL reporting.
- **DECISION NEEDED:** should the public demo let real users sign up, or only use a read-only demo account at first?
- **DECIDED (Dec 2026):** order of the next features: mood themes (F30, built) → roles (F31, built) → loans and EMIs (F32, built) and subscriptions (F33, built) → business vs personal (F16, for freelancers, built) → trades (F10, built) → a paid plan.
- **ASSUMPTION:** single currency (INR); timezone Asia/Kolkata.
- **ASSUMPTION:** a "consultation" is billed per session (not hourly or retainer).
