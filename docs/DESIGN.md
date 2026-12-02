# DESIGN: Personal Finance Dashboard

> Visual and interaction rules. The reference shots (the "Channel Analytics" style) are **inspiration for layout only**. We use our own colors, fonts, copy and imagery.

## As built
- Styling is plain CSS per component (`frontend/src/components/*.css`, `App.css`, `index.css`). There are no shared tokens yet; the `styles/` stubs were empty and have been removed.
- Components: `Welcome`, `Login`, `Register`, `Dashboard`, `Navigation4`, `Bento9`, `LightTunnel` (a decorative canvas effect), `EditProfileModal`.
- The dashboard uses mock data and has no loading, empty or error states.

**Gaps:** no design tokens, inconsistent spacing, no states, no responsive rules, and the focus/keyboard behaviour hasn't been checked.

## 1. Principles
1. **Numbers first.** The 4 headline stats are the largest text on the screen and can be read in under 2 seconds.
2. **Calm and dark.** Dark glass surfaces, with one warm accent used only for things you can act on or need to notice.
3. **Every number is real.** No fake stats or placeholder figures in production. Empty states say "No data yet" and explain how to add some.
4. **Mobile first.** Capturing data happens on the phone; analysis happens on desktop.
5. **AI is a suggestion.** Anything the AI filled in is marked and must be confirmed.

## 2. Tokens (to live in `frontend/src/styles/tokens.css`)

### Color (dark theme first, light theme later)
| Token | Value | Use |
|---|---|---|
| `--bg` | `#0E0E10` | Page |
| `--surface` | `rgba(255,255,255,0.06)` + `backdrop-filter: blur(20px)` | Cards (glass) |
| `--surface-strong` | `#1A1A1E` | Table rows, inputs |
| `--border` | `rgba(255,255,255,0.10)` | Card and input borders |
| `--text` | `#F4F4F5` | Primary text |
| `--text-muted` | `#A1A1AA` | Labels, secondary text |
| `--accent` | `#FF7A1A` (warm orange) | Primary buttons, active nav, focus ring |
| `--chart-1` | `#F5D547` (yellow) | Earnings line |
| `--chart-2` | `#E4E4E7` (light grey) | Clients line |
| `--positive` | `#34D399` | Income, gains |
| `--negative` | `#F87171` | Expenses, losses |
| `--warning` | `#FBBF24` | Low-confidence AI items |

Text must have at least 4.5:1 contrast against `--surface`. Never use color alone to signal meaning: always add a sign (+/−) or an icon.

### Type
| Token | Font / size / weight | Use |
|---|---|---|
| `--font-display` | Sora 600 | Page titles, stat numbers |
| `--font-body` | Inter 400/500 | Everything else |
| `--fs-stat` | 40px (28px on mobile) | Headline stats |
| `--fs-h1` | 28px | Page title |
| `--fs-h2` | 18px | Card titles |
| `--fs-body` | 15px | Body |
| `--fs-small` | 12px | Labels, captions |

Numbers use `font-variant-numeric: tabular-nums`. Amounts are formatted with `Intl.NumberFormat('en-IN', {style:'currency', currency:'INR'})`, giving ₹1,23,456 in Indian grouping. Large values are shortened as ₹1.2L or ₹3.4Cr.

### Spacing, radius, shadow
- **Spacing on a 4-pt grid:** `--sp-1` 4 · `--sp-2` 8 · `--sp-3` 12 · `--sp-4` 16 · `--sp-6` 24 · `--sp-8` 32 · `--sp-12` 48.
- **Radius:** `--r-sm` 10 · `--r-md` 16 · `--r-lg` 24 (cards) · `--r-pill` 999.
- **Shadow:** a single soft shadow, `0 8px 32px rgba(0,0,0,0.35)`, on raised cards only.

## 3. Components
| Component | Notes |
|---|---|
| `GlassCard` | Base surface: `--surface`, `--r-lg`, padding `--sp-6` |
| `StatTile` | Label + value + change vs. last period (↑/↓ + %) |
| `LineChart` | Two series (clients and ₹), month axis, tooltip, highlights the current month |
| `Sparkline` | Small trend in a table row, with no axes |
| `DataTable` | Sortable, sticky header, becomes a card list on mobile |
| `Button` | Variants: primary (accent), secondary (outline), ghost, danger |
| `Input`, `Select`, `DatePicker`, `AmountInput` | Amount input shows ₹ and only accepts numbers |
| `Chip` | Category and source tags (SMS / Statement / Receipt / Manual / AI) |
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
  D --> I[Import inbox]
  D --> Q[Quick add]
  D --> S[Settings]
  S --> SF[SMS forwarding setup]
```

## 5. Navigation and layout
- **Desktop (≥1024px):** a narrow left icon rail (Dashboard, Transactions, Clients, Import inbox, Settings) plus a top bar with the date-range filter, search and avatar.
- **Mobile (<768px):** a bottom tab bar with 4 tabs and a big central **+** button that opens quick-add.
- **Dashboard grid (desktop):** a 12-column grid. Row 1: hero (8 columns) + clients-vs-₹ chart (4). Row 2: stats strip inside the hero; latest purchase (4). Row 3: recent purchases table (12). **Mobile:** everything in a single column, in the same order.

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
- Respect `prefers-reduced-motion`: turn off chart animation and the `LightTunnel` effect.

## 9. Accessibility
- Everything works by keyboard; visible focus ring (2px `--accent`).
- Charts have a text summary and a "View as table" toggle.
- Touch targets are at least 44×44px. Form fields are linked to their error messages with `aria-describedby`.
- Page `<title>` updates on each route change.
