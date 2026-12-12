# DESIGN: Personal Finance Dashboard

> Visual and interaction rules. The reference shots (the "Channel Analytics" style) are **inspiration for layout only**. We use our own colors, fonts, copy and imagery.

## As built (Dec 2026)
- Style: **Lab notebook** (dark editorial), chosen from `docs/design/style-directions.html` (plates 01 and 02).
- Tokens live in `frontend/src/styles/tokens.css`; shared pieces in `frontend/src/styles/ui.css`; feature styles next to each feature.
- Screens: Welcome, Log in, Register, Overview (editable board, F29), Transactions, Clients, Settings, Profile, Quick add modal. Light/dark toggle and "hide amounts" (F25) in the navigation menu, saved per device.

- **App icon (F24):** "Notebook": ruled paper `#f1f0ec`, an ink italic Instrument Serif *K* `#0a0a0a`, a margin line `#7fa8dc` (fixed; an installed icon can't follow the mood tint). Flat, no glow. Source `docs/design/app-icon.html`; PNGs in `frontend/public/icons/` (192, 512, 512 maskable with the K inside the 80% safe zone, 180 apple-touch, 32 favicon). Splash and title bar use `#0a0a0a`.
- **Settings → Install the app:** a card before *Download your data*: a secondary *Install the app* button only when Chrome offers an install, "Installed" inside the installed app, otherwise a one-line tip (Chrome ⋮ menu → *Install app*).

## 1. Principles
1. **Numbers first.** Stat values are the largest text on screen and can be read in under 2 seconds.
2. **Monochrome and calm, plus one mood tint.** Near-black and warm off-white. The highlighted card, the active pill and primary buttons swap ink and paper, and a muted red is reserved for errors and overspend. Each account picks a mood (F30); its tint colours only five accents (highlighted stat card, active period pill, primary buttons, to-do checkbox, "today" badge) through `--tint` / `--tint-text`. Classic (the default) keeps the inverted ink. Everything else, including the focus ring, stays monochrome. The welcome page is ink and paper plus one colour, the water blue `#6da0d6`.

   | Mood | Dark tint (text `#0a0a0a`) | Light tint (text `#ffffff`) | Effect |
   |---|---|---|---|
   | Rainy | `#6da0d6` | `#2f6fae` | rain |
   | Sunny | `#f3b341` | `#9a6400` | sun glow |
   | Spring | `#9bd77e` | `#3f7d2a` | falling petals |
   | Autumn | `#e98a4f` | `#b5501b` | drifting leaves |
   | Winter | `#b9d8ee` | `#3b7ba2` | snowfall |
   | Night owl | `#c3b8ff` | `#5b4bc4` | twinkling stars |
   | Classic | `--accent` | `--accent` | none |

   Every pair is at least 4.5:1. Values live in `src/styles/tokens.css` and `src/lib/moods.js`; keep them in step.
3. **Three type voices, each with one job:** Anek Latin for reading (by an Indian type studio, with its own ₹ and tabular digits), *Instrument Serif italic* for one accent word per heading ("Welcome *back.*"), JetBrains Mono in small caps for labels, dates and tags inside cards and lists. **No small label above a page or section title**; if it matters, say it in the title or the line under it.
4. **Every number is real.** No fake stats. Empty states say what to do next.
5. **Mobile first.** Capturing happens on the phone; analysis on desktop.
6. **AI is a suggestion.** Anything the AI filled in is marked and must be confirmed.

## 2. Tokens (`frontend/src/styles/tokens.css`)

### Color (dark default; `[data-theme='light']` on `<html>` for light)
| Token | Dark | Light | Use |
|---|---|---|---|
| `--bg` | `#0A0A0A` | `#F4F3EF` | Page |
| `--surface` | `#131312` | `#FBFAF7` | Cards |
| `--surface-hover` / `--chip` | `#1C1C1A` / `#1F1F1D` | `#EFEEE9` / `#E6E4DE` | Hover, pills, avatars |
| `--border` | `#262624` | `#DCDAD3` | Hairlines (1px) |
| `--faint` | `#3A3936` | `#C9C7BF` | Decorative fills only, never text |
| `--text` | `#F1F0EC` | `#0D0D0C` | Primary text, ink |
| `--text-muted` | `#908F8A` | `#63625C` | Labels, secondary text |
| `--accent` / `--accent-text` | = `--text` / `--bg` | same | Inverted ink (badges, switches, segmented controls) |
| `--tint` / `--tint-text` | = `--accent` / `--accent-text`, or the mood's tint | the mood's deeper tint | Primary buttons, active pill, highlight card, to-do checkbox, "today" badge (F30) |
| `--mood-rgb` | the mood's tint as `r, g, b` | same | Weather effect colour |
| `--negative` | `#FF8F7D` | `#C2412D` | Errors, overspend |

Text keeps at least 4.5:1 contrast on `--surface`. Never colour alone: add a sign (+/−), a word or an icon.

### Type
| Token | Font | Use |
|---|---|---|
| `--font-body` / `--font-display` | Anek Latin 400/500/600 | Text, titles (400, tracking about −0.025em), stat numbers |
| `--font-serif` | Instrument Serif italic | One accent word per heading (`<em>`) |
| `--font-mono` | JetBrains Mono 500, 11px, uppercase, +0.08em | Labels, dates, tags (`.mono`, `.chip`) |
| `--fs-stat` | 38px (30px mobile) | Stat values |
| `--fs-h1` | 44px (34px mobile) | Page titles |

Numbers use `tabular-nums` and the class `.num`, which is also what "hide amounts" blurs. The switch spills ink: the blur goes on at once, and a wobbly blot (with two flecks) grows over each figure on screen, top to bottom, 60 ms apart (up to 40), sized to the text, then fades into the blur; showing puts the ink back and one skewed cloth stroke wipes it off left to right. Ink is `--tint` 62% into `#23232e` (dark) or 45% into `#07071a` (light), drawn above the nav (`lib/inkSpill.js`, `components/ui/inkSpill.css`). Just the blur with effects off or reduced motion. Amounts use `Intl.NumberFormat('en-IN')` (₹1,23,456); compact values ₹12.4K / ₹3.2L / ₹1.1Cr.

### Spacing, radius, shadow
- **Spacing on a 4-pt grid:** `--sp-1` 4 · `--sp-2` 8 · `--sp-3` 12 · `--sp-4` 16 · `--sp-6` 24 · `--sp-8` 32 · `--sp-12` 48.
- **Radius:** `--r-sm` 10 · `--r-md` 14 · `--r-lg` 20 (cards) · `--r-pill` 999.
- **Shadow:** only on floating things (modal, mobile tab bar).

## 3. Components
| Component | Notes |
|---|---|
| `Card` | Base surface: `--surface`, 1px `--border`, `--r-lg`, padding `--sp-4`; header = round icon badge + title with a serif word + action |
| `StatCard` | Mono label, big value, change vs. previous period; the highlighted one is inverted (`.stat-card--ink`) |
| `EarnedSpentBars` | Striped pill = earned, solid fill = spent; click a bar for its tooltip and % change; Monthly / FY |
| `Heatmap` | Time of day × weekday, 5 levels from dashed (none) to solid ink (most) |
| `BudgetCard` | Full width at the top of the Overview: title *Budget · Month*, the budget as a pencil button; a liquid bar (spent in `--tint` with a wavy top, bills still due striped, over in `--negative` with a mark at the budget); % and *left* or *+₹ over*; a figures line; top 4 categories + Other; last 6 months. Inline editor: slider (₹1,000 steps), ₹ field, *Every month from now* / *Just this month*, Save / Cancel. Hides the history, then the categories, when the card is short |
| `SavingForCard` | F35, full width under the Target card: title *Saving for*, the month's total set-aside and *Add* in the header; items in a grid of rows (name, price, *by Mar* or *past buy-by*, a thin `--tint` bar of saved ÷ price, saved), each with one action: *Set aside ₹X* (a small prefilled amount form), a `--tint`-bordered ✓ chip to undo it, *Bought it* when ready (price paid, prefilled), ✓ *Bought* to undo. Pencil opens edit (name, price, buy-by month, category, Bought it, two-step delete). The Budget card shows a *Set aside* figure when it's above ₹0. Each item has the mood's **jar** (64 × 79, `SeasonJar.jsx`, `src/lib/seasonJar.js`) filled to saved ÷ price: ink coins (Classic), rain water (Rainy), sea glass (Sunny), seeds with a sprout that leafs at 50% and flowers at the price (Spring), leaves (Autumn), a snow drift (Winter), fireflies that wander and blink (Night owl). A tick drops the season in as the lid lifts; *Bought* tilts the jar 40° and pours it out (the fireflies fly off); undo just shows the level. Ink and flat `--tint` fills; transform and opacity only. No glows; still with effects off or reduced motion. Demo `docs/design/mood-demos/seasonal-jar.html` |
| `Sparkline` | Small trend in a table row, with no axes |
| `DataTable` | Sortable, sticky header, becomes a card list on mobile |
| `Button` | Variants: primary (inverted ink), secondary (outline), ghost, danger; `.mini-btn` for small mono actions (REMIND, PAID) |
| `Input`, `Select`, `DatePicker`, `AmountInput` | Amount input shows ₹ and only accepts numbers |
| `Chip` | Mono uppercase pill for categories and sources; `.chip-btn` for filters (pressed = inverted) |
| `ConfidenceBadge` | High / Medium / Low for AI suggestions |
| `Modal`, `Drawer` | The drawer is for quick-add on mobile |
| `Toast` | Success and error messages, 4 s, announced to screen readers |
| `Skeleton`, `EmptyState`, `ErrorState` | Required on every data view |

Icons: Lucide (line icons, 20px). No emoji as icons.

## 4. Sitemap

```mermaid
flowchart TD
  W[Welcome] --> L[Login]
  W --> R[Register]
  L --> D[Dashboard]
  D --> T[Transactions]
  D --> C[Clients]
  C --> CD[Client detail]
  D --> A[Analytics, Autumn only]
  D --> I[Import inbox]
  D --> Q[Quick add]
  D --> S[Settings]
  S --> SF[SMS forwarding setup]
```

## 5. Navigation and layout
- **Tablet and desktop (≥768px):** the logo alone at the top left, and a floating bar centred at the top (`NavIsland.jsx`): Overview · Transactions · Clients · Analytics, a thin divider, **+**, and a menu button (two lines that turn into a cross). The open page has a `--tint` marker with the mood's mark (drop, sun, flower, leaf, snowflake, moon, ink blot); its two ends move on separate springs so it stretches between tabs. The bar's width and height move on springs (a small bounce); a `--tint` layer behind it springs a little faster, so the tint shows at the edge while it grows. Pointing at a tab (about 160 ms) grows it into that page's quick look, headed by the page name in the serif italic with a pen underline; **+** grows into Expense · Income · Session; the menu grows into the four pages in 48px serif italics with a short note each and the footer (avatar → Profile, Settings, hide amounts, light/dark, log out), and dims the page. Click toggles + and the menu so they stay; hovering closes after about 240 ms away. Scrolling down shrinks it to the current page and **+**. Panels are 560px wide. Shared panel content: `NavPanels.jsx`.
- **Mobile (<768px):** the logo and a menu button at the top, and a floating pill at the bottom (`TabBar.jsx`): Overview, Transactions, **+**, Clients, Analytics in five equal columns, with a `--tint` marker on the open page. It grows upward into the same panels: hold **+** for the add choices, hold a page for its quick look (tap opens it), the top menu button for the menu.
  - **Shrinks on scroll:** after 24 px of scrolling down it narrows to icons only (272 px wide); 24 px up, or near the top, brings the names back (`scrollStep` in `src/lib/tabBar.js`). Every page opens with the full bar.
  - **Hold for shortcuts:** a tap on **+** opens quick-add on Expense; holding it 380 ms makes the pill grow upward into Expense · Income · Session. ×, a tap outside or Esc closes it; ↑ on the focused + opens it from a keyboard.
  - No swipe between pages or swipe back: Android already has its own back gesture, and swipes would clash with dragging cards in Edit layout.
- **Overview board (F29):** below the welcome line and filters, every card is a widget on a 12-column grid (74 px rows, 12 px gaps) from 1100 px up; below that the cards stack in the account's saved order (2 columns from 768 px, 1 below).
- **Edit layout:** cards get a dashed border, a × to remove and a resize corner; drag to move (a dashed slot shows where it lands, other cards are pushed down); a widget library below the board adds widgets. Phones and tablets reorder by press-and-hold + drag or ↑/↓ buttons. Keyboard: arrows move, Shift+arrows resize, Delete removes. **Done** saves, **Cancel** reverts, **Reset to default**. Card content is inert while editing.
- **Wide screens (≥1440px):** the whole app shell (top bar and pages, content up to 1320px) is drawn at `zoom: 1.25` (`AppShell.css`), so it fills big monitors at the size the owner prefers. Full-screen overlays on `<body>` (water, mood effects) stay unzoomed. Code that measures inside the shell (mood skies in `useSkyArea`, Edit layout drag in `Board.jsx`, `LogoLoader`) divides screen pixels by `cssZoom()` from `src/lib/zoom.js`.

## 6. Forms
- Labels always sit above inputs; never use a placeholder as the only label.
- Validate when you leave a field and again on submit. Errors appear under the field, in `--negative`, with an icon.
- Quick-add: a single text box ("spent 250 on lunch") → shows a preview card of what the AI understood → **Confirm** or **Edit**.
- Destructive actions (delete a transaction, delete the account) need a confirmation dialog. Deleting the account also needs you to type your email.

## 7. States
| State | Rule |
|---|---|
| Loading | Skeletons shaped like the real content, no spinners on full pages |
| Empty | A short explanation plus one action ("Add your first client") |
| Error | Plain message + **Retry**. Never show raw server errors |
| Partial | Import inbox shows "12 imported · 3 need review · 2 duplicates skipped" |
| Offline | Banner + last loaded data, read-only |

## 8. Motion
- 150–250 ms ease-out for hover, press and opening a drawer. Charts animate once when first shown.
- **Month-end page turn:** the first time the Overview opens in a new month, last month waits on top as a closed notebook page (ruled paper, margin line in the tint) over a dimmed Overview: Earned, Spent and Kept (ringed in ink), up to three notes (top two categories, sessions with clients, earned vs the month before), a handwritten line from the share kept ("Kept a good share. Good month."; red Kept and "Spent more than came in. Fresh page." when overspent), a CLOSED stamp in the tint and a folded corner that wiggles. Drag it by the edge (it follows, finishes past about a third, else falls back), tap it, press Enter or *Turn the page*: it turns over its left edge, lifting and bending a little, with light across it and its shadow on the new month's page (day N, budget, spent and earned so far), lands as the left page of an open notebook (on a phone it lifts away), then the dialog fades to the Overview. Esc turns it too. Skipped when last month had nothing in it. Remembered per account on the device (the demo account: once per tab); a *November's page* button (book icon, before *Edit layout*) opens it again any time that month. Effects off or reduced motion: the recap still shows and simply fades. `frontend/src/features/dashboard/MonthPageTurn.jsx`, `monthTurn.css`, `frontend/src/lib/pageTurn.js`, demo `docs/design/mood-demos/page-turn.html`
- **Odometer numbers:** the *Earned · Spent · Saved* amounts on the Overview roll like a car's odometer when they change (switching period, or a new entry): each digit is a drum keyed by its place from the right, so the ones and tens spin whole turns on a big change while the top digits barely move; up when the amount grows, down when it shrinks, with a hair of overshoot. A drum slides in or shrinks away when the number of digits changes, commas moving with it, and the digits fade at the window's top and bottom mid-roll. The change rises small in the card's bottom right and fades (red when it is bad news: more spent, or less earned or saved; otherwise plain ink). The first value just shows. Effects off or reduced motion: the number simply changes. `frontend/src/components/ui/Odometer.jsx`, `frontend/src/lib/odometer.js`, demo `docs/design/mood-demos/odometer.html`
- **Charts drawn by pen:** the first time *Earned vs spent* (Overview) or the year chart (Analytics) comes into view, a small fountain pen (ink outline, `--surface` body) draws it in order: grid lines inked left to right with their values appearing, each bar scribbled in from the bottom up in a quick zigzag, outlines inked, labels and dots appearing as the pen passes, then the % kept line drawn slowly. Between marks the pen lifts and hops. About 3.5 s on either chart; Monthly ↔ FY draws again. Hand touches stay after: a red wavy line under a month that spent more than it earned, and a loose ink ring round the best month on the year chart. Effects off or reduced motion: the chart is simply there. Marks are `data-pen="stroke | fill | fade"` on SVG elements; `frontend/src/lib/penDraw.js`, `usePenDraw.js`, demo `docs/design/mood-demos/pen-charts.html`
- **Welcome page:** flat ink on paper, no glows. **Opening** (3.5 s; a click, Esc or Tab skips it): KYM on ruled paper, its dot drops and the lines ripple, then the night side opens out of the dot while the page tips back into a sea. **Sea:** made-up rupees fall in and splash by size; press and hold to drop your own (₹10 to ₹1,00,000); a paper boat rides the waves, a rupee coin is the moon, and income fills a piggy bank of stars that a ₹1,00,000 drop breaks. **Scroll:** the sea tips back up into the page and the splashes become a chart. **Features:** six folded pages (Clients, Budget, Take-home, Big buys, Your year, Moods) unfold as they scroll in; list only what the app does today. **Four text sizes** (`--w-hero`, `--w-title`, `--w-mid`, `--w-text` in `welcome.css`), 24px between title, text and buttons, and every button gets the tide on hover. No eyebrows, row numbers, tags or footnotes. With reduced motion: no opening, a still sea, a still chart, every page open. Code: `src/features/welcome/` (`SeaHero.jsx` with `sea/createSea.js`, `FoldedFeatures.jsx` with `useUnfold.js`).
- **Edit-mode water (F29):** touching a card drops a bead of the intro blue `rgb(109,160,214)` that floods it (220 ms fall, 550 ms flood); a ripple simulation reacts to the cursor and to dragging (water piles up opposite the motion); leaving drains it into a drop that follows the cursor (420 ms + 650 ms). Wet cards switch to white text. Only exists in edit mode.
- **Summer sky (F30, Sunny only):** a flat sun (`#f3b341`, no glow or gradient) **sits at one spot** beside the welcome text, about halfway across the free area and 42% down (the owner's drawing, Dec 2026); it doesn't travel. India time still sets its look: from 16:30 it deepens toward `#e2552c`, its rays shorten and it dims; from 18:30 to 06:00 a still moon in the real phase takes the same spot. The 22 rays (long and short alternating) breathe on a 5 s CSS loop. An ink cloud (the Rainy sky's drawing, chalk/paper, no rain) covers the sun's lower left and a smaller one (0.65×) sits to its right, both min(sun box × 0.95, room ÷ 4) wide (none under 28 px), drifting slowly (22 s and 17 s). By day three small birds in white marker (`--text`, so dark ink on the light theme) sit just left of the sun and only flap their wings in place (1.1 s, out of step); none at night or when they'd be under 10 px (phones). The sun's box is 125 px (80 px on phones). It all keeps to the free space right of the welcome text, or the strip above the name on phones, so it never sits behind text (`summerScene` in `src/lib/sky.js`). Still when effects are off or with reduced motion; paused in a hidden tab. Edit-mode water glints gold (`#ffd98a`) by day, silver (`#eef4ff`) at night.
- **Rainy sky (F30, Rainy only):** an ink-drawn group beside the welcome text: two clouds close together in front of a bigger one, each with round puffs, short creases where puffs meet and pen hatching along the underside (`src/lib/inkCloud.js`). Dark theme is "chalk": clouds in `--surface` with a `--text` outline and `--text-muted` hatching; light theme is "paper": near-white `--surface` clouds with dark ink. They drift slowly with a thin drizzle in the mood's `--tint`. The group is a **budget gauge** in four steps: **sun** (an ink sun: the summer sun's disc and rays with an ink outline and hatching, the big cloud small behind it, no rain), **cloud** (the big cloud grows over the sun), **rain** (the drizzle), **storm** (fill `--chip` dark / `--faint` light, hatching in `--text` reaching higher, more and faster slanted rain, a bolt in `--negative` flashing twice about every 7 s). Steps change over about 1.2 s (transform and opacity only) and follow the budget slider live. A bill past due or a session unpaid over 7 days also brings the storm; it clears as soon as that's fixed. No colour values of its own. Still with effects off or reduced motion (the bolt then shows without flashing); paused in a hidden tab. Edit-mode water gets small rain drops.
- **Spring sky (F30, Spring only):** an ink blossom branch reaches in from the top right of the free space beside the welcome text (drawing 480 × 220, fitted to the area and right-aligned; none under 120 px wide). Branch and twigs in `--text` with `--text-muted` hatching; leaves, sepals and stamens in `--tint`; five-notched petals `#f4efe9` outlined in `--bg` (dark) or white outlined in `--text` (light), blush `#e9c9cf` / `#f2d6db`. It is a **savings gauge** from saved ÷ earned this month (`bloomFor` in `src/lib/bloom.js`): **bare** (spent more than earned: half the buds, no leaves), **buds** (under 10%: 2–5 leaves), **opening** (10–25%: 1 to 10 blossoms, 2 falling petals), **full** (25%+: all blossoms, 7 falling petals, a tint butterfly). No earnings shows buds, or bare if there's spending. The branch sways ±1.3° (9 s); blossoms open with a small overshoot (1.3 s); transform and opacity only. Still with effects off or reduced motion (no falling petals); paused in a hidden tab.
- **Classic window (F30, Classic only):** an ink window in the free space beside the welcome text (drawing 360 × 250, fitted to the area and right-aligned; none under 150 px wide): frame with a cross bar, sill, a curtain tied back on the left, flat rooftops with a water tank outside, a potted plant on the sill. Ink and paper only (`--text` lines, `--text-muted` hatching, `--surface`/`--bg` fills); the storm's bolt in `--negative` is its one colour, since Classic keeps red for overspend. It brings the three skies together (`windowScene` in `src/lib/classicWindow.js`): the **light** follows the Summer clock (`skyAt`: the Rainy ink sun crosses the glass 06:00–18:30, smaller from 16:30; the moon in its real phase with stars at night), the **weather** follows the Rainy step (`useWeather`: clear, a big cloud over the sun, rain with drops sliding down the glass, storm with darker clouds, slanted rain and a flashing bolt), and the **plant** follows the Spring stage (`bloomFor`: bare stick, 2–5 leaves and a bud, 7 leaves and 1–3 flowers, full bloom with 2 falling petals). Loading or errors show clear weather and a bud. Rays breathe (5 s), clouds drift, curtain and plant sway; transform and opacity only. Still with effects off or reduced motion (the bolt then shows without flashing); paused in a hidden tab.
- **Night owl sky (F30, Night owl only):** an ink owl on a branch in the free space beside the welcome text (drawing 360 × 250, fitted and right-aligned like the Classic window; none under 150 px wide), a paper lantern hanging from the branch, the moon and stars above. Ink and paper; Night owl's `--tint` only for the lantern's glow and the "hoo". It keeps watch over **late-night buys** (`nightWatch` in `src/lib/nightOwl.js`, from `useSpendTimes`): expenses 22:00–04:00 India time in the last 30 days, each a moth (up to 6). The owl: none, content with heavy eyelids; 1–2, watching, head turning; 3–5, eyes wide; 6+, ear tufts up and feathers puffed. A buy since the latest 22:00 while still late: a soft "hoo hoo". Night (18:30–06:00, `skyAt`): moon in its real phase, stars twinkle, lantern lit, moths fly round it. Day: owl asleep with a few "z", lantern out, faint moon, moths resting on the branch. Loading or errors show no moths. Never an amount or a warning. Lantern swings, owl blinks; transform and opacity only. Still with effects off or reduced motion; paused in a hidden tab.
- **Autumn sky (F30, Autumn only):** a lo-fi exam-season study desk in the free space beside the welcome text (drawing 400 × 230, fitted and right-aligned; none under 150 px wide; speech bubble only from 260 px). Ink and paper with Autumn's `--tint`; warm lamp light, dry wood and the coffee are its own colours. A window with an autumn tree dropping leaves, a lamp and its warm cone, MATHS and ECONOMICS textbooks with a beanie cat asleep on top, a notebook with a scribbling pencil. The iced latte is the **budget left** (`latteFor` in `src/lib/studyDesk.js`, from `useBudgetNumbers().ratio`, so it follows the slider draft): level 1 − ratio, full with no budget, the % on the sleeve, never an amount. Bubble: ≥ 50% left "locked in. latte's still full", 20–49% "half a latte, half the syllabus", 1–19% "running on ice cubes + vibes", 0% "budget's out. library water it is". The warm sticky note shows the next open to-do due within 14 days ("Call Ravi · in 3d", "· today", "· late"; title cut to 12 characters; "plan ur week" with none); the other says "u got this". A tap: "*sip* ok, one more chapter" for 2.2 s, the ice jiggles, the straw fizzes and a gust blows leaves off the tree. Loading or errors: a full latte and no bubble. Transform and opacity only. Still with effects off or reduced motion (a tap only changes the bubble); paused in a hidden tab.
- **Winter sky (F30, Winter only):** an aurora camp in the free space beside the welcome text (drawing 400 × 222, a rounded night panel, fitted and right-aligned; none under 150 px wide; speech bubble only from 260 px). Stars twinkle over mountains with snow caps, snowy ground, a tent with a warm door and a stargazer, both in Winter's `--tint`. Three aurora ribbons in the tint (the middle one with a touch of green) follow **saved ÷ earned this month** (`auroraFor` in `src/lib/aurora.js`, from `useSummary`): strength 0.15 + 0.85 × min(% saved, 40) / 40. Bubble: no earnings and no spending "quiet sky. log something?"; 0–9% "faint glow. it's a start"; 10–24% "the sky's glowing up"; 25%+ "main character sky rn". Spending beats earnings: hatched clouds, no aurora, "aurora's on break (overspent)". Each ribbon is one fixed wave twice the width that slides left on a loop and breathes up and down, so the motion is CSS only. A tap: a shooting star and the next wish in turn for 2.6 s ("manifesting 40% saved", "wish granted: no impulse buys", "universe said: chill on swiggy", "manifesting a fat invoice"). Loading or errors: a faint glow and no bubble. Never an amount. Still with effects off or reduced motion; paused in a hidden tab.
- **Analytics page (F30, Autumn only):** "Your year" for the Indian FY. A ruled notebook page (paper `--surface`, `#fffdf7` on light; a `--tint` margin line; punched holes) with 12 month slots, 6 per row (4 under 520 px wide). Each month a leaf taped down (maple, ginkgo, oak, birch in turn), coloured in `--tint` from the bottom up to the share of earnings kept, full at 40%; spent more than earned: dry and cracked (`#8a6a4a` dark, `#7a5a3a` light); this month hangs from its tape and swings; later months are dashed empty slots. A leaf is a button (Enter or Space) that fills the month panel beside it (below it under 860 px). Then four totals (Kept on the tint), earned vs spent bars (earned solid, spent hatched, % kept as a tint line), and lists with thin tracks. Amounts use `.num` so Hide amounts blurs them. Swing and hover shiver stop with effects off or reduced motion.
- **Receipt (Quick add):** after Quick add saves, a thermal-style receipt prints out of the nav (down from the floating bar on computers, up out of the pill on phones). A dark slit opens along the bar's edge (160 ms), and the paper feeds out in **bursts**: steps of 9 px at 34 ms, a 120 ms beat after each dashed rule, 200 ms after the total. It sways a little from the slit as it hangs (under 1°). Paper stays light in both themes (`#efede6` dark, `#fffef9` light) with a hairline edge; ink only, except the mood's own mark (drop, sun, petals, leaf, snowflake, moon; an ink blot on Classic, `lib/seasonMarks.js`) in `--tint` by the serif *Know your money*. It shows a number from the record's id, the time in India, the item or client, category and method or fee and TDS, the total (SPENT, RECEIVED, TO RECEIVE), a barcode and a zigzag edge. After 380 ms it **tears one side first** (a tilt about the near corner), the torn edge goes ragged and the slit closes; the slip drops a little and **flutters** (460 ms), then **folds** (tips back flat in 3D) and files itself into the Transactions tab (Clients for a session) (640 ms), and the tab gives a small bounce. Amounts blur with hide amounts. Nothing with effects off or reduced motion. `frontend/src/lib/receipt.js`, `styles/receipt.css`, demo `docs/design/mood-demos/receipt-print.html`
- **Tear-out delete (Transactions):** deleting a row tears it out along a ragged edge (a copy of the row in paper, clipped to a torn polygon), lifts it, crumples it into a 34 px paper ball that hops and falls off the screen, while the row closes its gap (about 0.7 s). No confirm box: a bar at the bottom (above the tab bar on phones) says *Deleted …* (for a session's income: *Its session goes back to unpaid.*) with **Undo** for 5 s; only then is the delete sent, or sooner when another row is deleted or the page is left. Undo grows the row back. A failed delete (the read-only demo) brings the row back with the error. With effects off or reduced motion the row just goes. `frontend/src/lib/tearOut.js`, `frontend/src/features/transactions/useTearDelete.js`, `frontend/src/components/ui/tearOut.css`, demo `docs/design/mood-demos/six-ideas.html`
- **PAID stamp (Due & owed):** switching a bill paid or pressing PAID on a session brings a small wooden rubber stamp down on the row (900 ms: down, a short press, up). At the press it leaves a PAID print with the date in `--tint`, in a double-bordered box at a slight angle (fixed per record), rough-edged with uneven ink (one SVG turbulence filter, no glow), a few ink specks around it, and the card takes a 2 px knock. Paid bills keep the print; a paid session leaves the list once the stamp has landed (850 ms). Undo removes it. With effects off or reduced motion the print just appears. `frontend/src/components/ui/PaidStamp.jsx`, demo `docs/design/mood-demos/paid-stamp.html`
- **Budget bar:** the levels move with clip-path transitions (the wave is never stretched); a ripple crosses the bar when the committed amount changes; the wave drifts slowly. Still with effects off or reduced motion; paused in a hidden tab.
- Respect `prefers-reduced-motion`: turn off chart animation and the `LightTunnel` effect; the edit-mode water becomes a flat blue fill, and cards snap without sliding.

## 9. Accessibility
- Everything works by keyboard; visible focus ring (`1.5px solid var(--text)`, never tinted).
- Charts have a text summary and a "View as table" toggle.
- Touch targets are at least 44×44px. Form fields are linked to their error messages with `aria-describedby`.
- Page `<title>` updates on each route change.
