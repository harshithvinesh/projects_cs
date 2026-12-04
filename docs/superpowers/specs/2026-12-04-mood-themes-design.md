# Mood themes (design)

Status: waiting for approval · Date: 2026-12-04

## Why
The owner wants the app to show each person's personality, the way the intro's water and rain already show his own "rainy person" side. At signup (and later in Settings) the app asks **"What kind of person are you?"**; the answer tints the app and picks a short weather effect. It's the first of three planned parts: mood themes → roles ("Who are you?": student, salaried employee, freelancer; several allowed) → loans/EMIs and subscriptions → business vs personal (freelancer). Users in view: the owner (student, soon freelancer), his father (government employee), a friend starting a job; each has their own private account.

## Decided with the owner
- **Option A, a tint:** today's black/off-white "Lab notebook" look stays; the mood colours only a few accents (highlighted card, active pill, primary buttons, the to-do checkbox and "today" badge) and brings one effect. (Mockups: `.superpowers/brainstorm/…/mood-intensity.html`, `moods.html`.)
- **Seven moods**, with these colours (dark mode), effects and answer lines:

| Mood | Tint | Effect | Answer line |
|---|---|---|---|
| Rainy | `#6da0d6` (the intro's water blue) | rain | "I love the monsoon and a quiet evening." |
| Sunny | `#f3b341` | sun glow | "Bright, warm, always on the go." |
| Spring | `#9bd77e` | falling pink petals | "Fresh starts and new plans." |
| Autumn | `#e98a4f` | drifting leaves | "Calm, steady, a little nostalgic." |
| Winter | `#b9d8ee` | snowfall | "Cool-headed and careful." |
| Night owl | `#c3b8ff` | twinkling stars | "I do my best thinking late." |
| Classic | none (today's inverted ink) | none | "Just the numbers, please." |

- **Saved on the account** in new `User` columns (not a JSON blob, not device-only). New users choose at signup; anyone can change it later; it follows the account to every device.

## Calls I made (owner can correct)
- **Effects play at moments only**, never continuously: (1) once each time the app is opened while logged in (once per browser session: a fresh login, or reopening the app/tab; about 2.5 s over the Overview), (2) right after **creating** an expense, income, session or bill, or switching a bill or session to **paid** (about 2 s); not on edits, deletes or to-dos; at most once per 10 seconds, so bulk actions (later: Import inbox confirms) play it once, (3) Edit layout keeps today's water effect unchanged. The welcome page and the KYM intro stay as they are (brand, before anyone is known).
- **Off switch** in Settings (`effects`), and **no effects at all** when the device asks for reduced motion.
- **Light mode** uses a deeper shade of each tint so text on it keeps ≥ 4.5:1 contrast (DESIGN.md rule). Suggested: Rainy `#2f6fae`, Sunny `#9a6400`, Spring `#3f7d2a`, Autumn `#b5501b`, Winter `#3d7ea6`, Night owl `#5b4bc4`, with white text on them; the builder checks every pair.
- **Existing accounts** start on Classic and see the picker once (because `moodChosenAt` is empty). **Skip** keeps Classic and stops the prompt.
- **Demo account** can't save (shared by every visitor): its mood lives in that browser tab only, like its layout. The seed gives the demo Rainy, already chosen, so recruiters see a mood without a prompt.
- **On logout** the device's cached mood is cleared, so the next person on a shared device doesn't see it.

## Goals / non-goals / anti-goals
- Goals: pick a mood at signup and in Settings; tint + effect follow the account; no flash of the wrong colour on load.
- Non-goals: roles and feature gating (next design); full colour palettes; sounds; custom colours; per-device moods.
- Anti-goals: anything that makes numbers harder to read (effects over numbers for long, low contrast); effects that run continuously or drain the battery; a prompt that nags after it's been answered or skipped.

## Approaches (storage)
1. **Columns on `User` (chosen):** checked by the database, simple to read in `/me`.
2. One JSON `preferences` field: flexible but unchecked; roles will gate features and deserve real columns. Rejected.
3. Device only (like dark/light): doesn't follow the account. Rejected.

## Design
**Database** (one migration)
- `enum Mood { RAINY SUNNY SPRING AUTUMN WINTER NIGHT CLASSIC }`
- `User.mood Mood @default(CLASSIC)`, `User.effects Boolean @default(true)`, `User.moodChosenAt DateTime? @db.Timestamptz(3)`.

**API** (auth module, existing patterns)
- `GET /api/auth/me` and the login/register responses include `mood`, `effects`, `moodChosenAt`.
- `PATCH /api/auth/preferences` body `{ mood?, effects? }` (zod; at least one field; `mood` one of the seven). Setting `mood` also sets `moodChosenAt = now`. Returns the public user. Demo account → `403 DEMO_READ_ONLY`. Unauthenticated → 401.
- Account CSV export: not changed (preferences aren't financial records).

**Frontend**
- Tokens: a **new** pair `--tint` / `--tint-text` (default: `var(--accent)` / `var(--accent-text)`, so Classic looks exactly like today) plus `--mood-rgb` for the effect, set per mood under `:root[data-mood='rainy']` and light variants under `[data-theme='light'][data-mood=…]`. `--accent` itself is **not** changed. Only the highlighted card, active pill, primary buttons, to-do checkbox and "today" badge switch to `--tint`. Everything else that uses `--accent` (including the welcome page) stays as it is.
- **Focus ring stays untinted** (`1.5px solid var(--text)`, as in `index.css` today) so it's always clearly visible; DESIGN.md's "2px `--accent`" line is corrected to match the code.
- `public/theme-init.js` also applies `localStorage['kym:mood']` (or, for the demo, the tab's `sessionStorage` value) before React loads (no flash). The app writes that key whenever the user's mood is known and removes it on logout.
- **Mood picker** (one component, used twice): seven cards (name, answer line, colour, a still preview of the effect). Shown as a step after register / first Google sign-in, and as a one-time modal when `moodChosenAt` is null. Buttons: **Save** and **Skip**. Built so the roles question can be added as another step later.
- **Settings → "Look and feel"**: the same seven cards plus the effects switch.
- **Effect player** (`src/lib/moodFx.js`): one full-screen, `pointer-events: none` canvas; `playMood(mood, ms)` draws that mood's effect and removes itself after `ms`; does nothing for Classic, when `effects` is off, or with reduced motion; pauses in a hidden tab. Triggered on app start when logged in (a `sessionStorage` flag makes it once per browser session) and through one shared `celebrate()` helper called from the create and mark-paid mutations' `onSuccess`, with the 10-second cooldown.
- Demo: picker and Settings still work, but save to `sessionStorage` instead of the API.

**Docs:** DESIGN.md principle 2 becomes "monochrome and calm, plus one mood tint" with the table above; DATABASE.md (User fields), API.md (`PATCH /auth/preferences`), PRD (new feature row F30 Mood themes, and the planned roles / loans and EMIs / subscriptions as DECISION NEEDED rows).

## Tests
- Backend: preferences success (mood saved, `moodChosenAt` set; effects only leaves `moodChosenAt` alone), validation (unknown mood, empty body → 400), unauthenticated → 401, demo → 403, `/me` returns the three fields, new users default to CLASSIC / effects on / not chosen.
- Frontend (checked in the browser): picker after register; one-time prompt for an existing account and not after Skip; tint changes instantly and survives reload without a flash; effect plays after saving an expense and not with effects off or reduced motion; demo keeps the mood per tab; light-mode contrast.
- `npm test`, frontend lint and build green.

## Left to the builder
Exact effect drawing (particle counts, speeds) within "short and light"; picker layout on phones (follow DESIGN.md); copy for the Settings section; how the effect player hooks into mutations (one shared helper).
