# Mood themes Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Each account picks one of seven moods (at signup, once for existing accounts, and in Settings); the mood tints a few accents and plays a short weather effect at set moments.

**Architecture:** Three new `User` columns (`mood`, `effects`, `moodChosenAt`) and `PATCH /api/auth/preferences`. The frontend sets `data-mood` on `<html>` (also before React loads, from a device cache), a new `--tint` / `--tint-text` token pair colours five accents, and one canvas player draws the mood's effect on app open and after create / mark-paid actions.

**Tech Stack:** Express 5, Prisma 6, PostgreSQL 16, zod, Vitest + Supertest; React 19 + Vite, TanStack Query, plain CSS tokens, canvas 2D.

**Spec:** `docs/superpowers/specs/2026-12-04-mood-themes-design.md`

## Global Constraints
- Moods (API values): `RAINY SUNNY SPRING AUTUMN WINTER NIGHT CLASSIC`; `data-mood` values are the same in lower case (`night` for NIGHT).
- Dark tints: Rainy `#6da0d6`, Sunny `#f3b341`, Spring `#9bd77e`, Autumn `#e98a4f`, Winter `#b9d8ee`, Night `#c3b8ff`. Light tints (white text): Rainy `#2f6fae`, Sunny `#9a6400`, Spring `#3f7d2a`, Autumn `#b5501b`, Winter `#3d7ea6`, Night `#5b4bc4`. Every tint/text pair ≥ 4.5:1 (adjust a shade only if a pair fails, and ledger it).
- Answer lines (exact copy): Rainy "I love the monsoon and a quiet evening." · Sunny "Bright, warm, always on the go." · Spring "Fresh starts and new plans." · Autumn "Calm, steady, a little nostalgic." · Winter "Cool-headed and careful." · Night owl "I do my best thinking late." · Classic "Just the numbers, please."
- `--accent` is never changed. Only these switch to `--tint`/`--tint-text`: highlighted stat card, active pill, primary buttons, to-do checkbox, "today" badge. Welcome page and focus ring unchanged.
- Effects: ~2.5 s on app open (once per browser session), ~2 s after create expense/income/session/bill or mark bill/session paid; ≥ 10 s apart; none for Classic, `effects=false`, or `prefers-reduced-motion`; never on edits, deletes, to-dos.
- Demo account: API refuses (`403 DEMO_READ_ONLY`); frontend keeps the demo's mood in `sessionStorage`. Seed gives the demo RAINY, already chosen.
- Device cache key `kym:mood` (localStorage), demo key `kym:mood` in sessionStorage; cleared on logout.
- No new dependencies. Never read `.env` files.

## Review Focus
1. A new user who skips the picker is never asked again; an existing account is asked exactly once.
2. Reload in every mood × light/dark shows the right tint with no flash of Classic first.
3. Five quick saves in a row play the effect once, not five times.
4. Logging out and logging in as someone else on the same device never shows the previous person's mood.
5. Light mode: every tinted button and card stays readable (≥ 4.5:1).

---

### Task 1: Mood columns and preferences API

**Files:**
- Create: `backend/prisma/migrations/20261204170000_mood/migration.sql`, `backend/src/modules/auth/preferences.test.js`
- Modify: `backend/prisma/schema.prisma`, `backend/src/modules/auth/auth.schema.js`, `auth.service.js`, `auth.controller.js`, `auth.routes.js`, `backend/prisma/seed.js`

**Interfaces:**
- Produces: `publicUser` adds `mood` (string enum), `effects` (boolean), `moodChosenAt` (ISO string | null). `PATCH /api/auth/preferences` body `{ mood?, effects? }` → `{ data: { user } }`.

- [ ] **Step 1: Write failing tests** in `preferences.test.js`:
  - `new users start on Classic with effects on, not chosen` → after register, `GET /api/auth/me` user has `mood: 'CLASSIC'`, `effects: true`, `moodChosenAt: null`.
  - `saving a mood sets moodChosenAt` → PATCH `{ mood: 'RAINY' }` → 200, `mood: 'RAINY'`, `moodChosenAt` a date; `/me` returns the same.
  - `effects alone leaves moodChosenAt empty` → PATCH `{ effects: false }` → `effects: false`, `moodChosenAt: null`.
  - `rejects an unknown mood and an empty body` → `{ mood: 'STORMY' }` → 400 `VALIDATION_ERROR`; `{}` → 400.
  - `needs a login` → no cookie → 401.
  - `the demo account can't save` → demo login → 403 `DEMO_READ_ONLY`.
- [ ] **Step 2: Run** `npx vitest run src/modules/auth/preferences.test.js` → FAIL (404 route / missing fields).
- [ ] **Step 3: Migration** `20261204170000_mood`: `CREATE TYPE "Mood" AS ENUM (...)`; `ALTER TABLE "User" ADD COLUMN "mood" "Mood" NOT NULL DEFAULT 'CLASSIC', ADD COLUMN "effects" BOOLEAN NOT NULL DEFAULT true, ADD COLUMN "moodChosenAt" TIMESTAMPTZ(3)`. Matching `enum Mood` and fields in `schema.prisma`; `npx prisma generate`.
- [ ] **Step 4: Implement.** `preferencesBody` (zod: `mood` enum, `effects` boolean, partial, refine non-empty). `updatePreferences(userId, { mood, effects })`: demo → `DEMO_READ_ONLY`; `moodChosenAt: new Date()` only when `mood` is present. Route `router.patch('/preferences', protect, validate({ body: preferencesBody }), controller.updatePreferences)`. `publicUser` adds the three fields. Seed: demo user `mood: 'RAINY', moodChosenAt: new Date()`.
- [ ] **Step 5: Run** `npm test` → all pass.
- [ ] **Step 6: Commit** `feat(auth): mood and effects preferences on the account`.

### Task 2: Mood tokens, tint and the no-flash cache

**Files:**
- Create: `frontend/src/lib/moods.js`, `frontend/src/app/useMood.js`
- Modify: `frontend/src/styles/tokens.css`, `frontend/public/theme-init.js`, the CSS for the five tinted elements (`src/styles/ui.css`, `src/components/layout/AppShell.css`, `src/features/dashboard/dashboard.css`), `frontend/src/api/index.js` (`authApi.updatePreferences`), `src/app/useAuth.js` (logout clears the cache), `docs/DESIGN.md`
- Test: scratchpad `mood-check.mjs` (node, imports `src/lib/moods.js`)

**Interfaces:**
- Produces: `MOODS` — ordered array of `{ id: 'RAINY', attr: 'rainy', name: 'Rainy', line, tintDark, tintLight, textDark, textLight, effect: 'rain'|'sun'|'petals'|'leaves'|'snow'|'stars'|null }`; `moodAttr(id): string|null` (null for CLASSIC / unknown); `contrast(hexA, hexB): number`.
- `useMood()` → `{ mood, effects, chosen, save({ mood?, effects? }), isDemo }`; applies `data-mood` to `<html>` and writes the device cache whenever the user's mood is known; demo saves go to `sessionStorage`.
- `clearMoodCache()` used by logout.

- [ ] **Step 1: Write failing checks** in `mood-check.mjs`: `MOODS` has the 7 ids in the Global Constraints order with the exact answer lines and tints; `moodAttr('NIGHT') === 'night'`, `moodAttr('CLASSIC') === null`, `moodAttr('X') === null`; for every mood with a tint, `contrast(tintDark, textDark) >= 4.5` and `contrast(tintLight, textLight) >= 4.5`.
- [ ] **Step 2: Run** `node mood-check.mjs` → FAIL (module missing).
- [ ] **Step 3: Implement `moods.js`** (WCAG relative-luminance contrast) → check passes; pick `textDark` per tint (`#0a0a0a` expected) and `textLight` `#ffffff`.
- [ ] **Step 4: Tokens.** `:root { --tint: var(--accent); --tint-text: var(--accent-text); }`; per mood `:root[data-mood='rainy'] { --tint: …; --tint-text: …; --mood-rgb: r, g, b }` and `:root[data-theme='light'][data-mood='rainy'] {…}`. Switch the five elements' `--accent`/`--accent-text` uses to `--tint`/`--tint-text` (highlight card `.ov-stat--hi`-style rule, active pill, `.btn--primary`, to-do checkbox, today badge); leave every other `--accent` use alone.
- [ ] **Step 5: No flash.** `theme-init.js` reads `sessionStorage['kym:mood']` then `localStorage['kym:mood']` and sets `data-mood` (only known values). `useMood` keeps `<html>` and the cache in step with `/me`; logout calls `clearMoodCache()` and removes `data-mood`.
- [ ] **Step 6: Browser check** (dev servers on :5173/:4000, a test account): set each mood via the API, reload → right tint, no Classic flash (check `data-mood` is present before React renders via `document.documentElement.dataset.mood` in the first script tick); light mode tints readable; welcome page and focus ring unchanged; logout clears `data-mood` and the key.
- [ ] **Step 7: DESIGN.md** principle 2 → "Monochrome and calm, plus one mood tint" with the tint table; focus-ring line corrected to `1.5px solid var(--text)`.
- [ ] **Step 8: Verify** frontend `npm run lint`, `npm run build`, `node mood-check.mjs`. **Commit** `feat(ui): mood tints with a flash-free cache`.

### Task 3: Mood picker: signup, one-time prompt, Settings

**Files:**
- Create: `frontend/src/features/mood/MoodPicker.jsx`, `MoodPrompt.jsx`, `mood.css`
- Modify: `frontend/src/features/auth/AuthPage.jsx` (after register → picker step), `frontend/src/components/layout/AppShell.jsx` (renders `MoodPrompt`), `frontend/src/features/settings/SettingsPage.jsx` ("Look and feel" card)

**Interfaces:**
- Consumes: `MOODS`, `useMood()` (Task 2).
- Produces: `<MoodPicker value onChange />` (seven cards, radio-group semantics, keyboard arrows), `<MoodPrompt />` (modal shown when logged in and `chosen === false`; **Save** saves the picked mood; **Skip** saves `CLASSIC`, which sets `moodChosenAt`, so it never shows again).

- [ ] **Step 1: Browser repro (RED)** as a fresh test account: after register no picker appears; Settings has no mood section.
- [ ] **Step 2: Implement** `MoodPicker` (each card: name, answer line in the serif accent, tint swatch, still preview of the effect; `role="radiogroup"`/`role="radio"`, arrow keys move, Enter/Space choose), `MoodPrompt` (dialog, focus trapped, Esc = Skip), register flow shows the picker as step 2 before navigating (Skip/Save then continue), Settings card with picker + "Weather effects" switch (`effects`).
- [ ] **Step 3: Browser check (GREEN):** register → picker → Save Spring → tint green everywhere; register another → Skip → never prompted again (reload, re-login); existing account without `moodChosenAt` → prompt once; Settings changes mood and effects and survives reload; demo: picker/Settings change the tint for this tab only (API not called; check network); phone width 375 px usable.
- [ ] **Step 4: Verify** lint + build. **Commit** `feat(ui): pick your mood at signup and in Settings`.

### Task 4: Weather effects

**Files:**
- Create: `frontend/src/lib/moodFx.js`, `frontend/src/lib/celebrate.js`
- Modify: `src/app/useMood.js` (play on app open), `src/features/quick-add/TransactionForm.jsx`, `ConsultationForm.jsx`, `src/features/dashboard/useDues.js` (`useCreateBill`, `useToggleBillPaid` when `paid`), `src/features/dashboard/useDashboard.js` (`useSetConsultationStatus` when `PAID`), any other "mark session paid" mutation found by `grep -rn "status: 'PAID'" src`
- Test: scratchpad `fx-check.mjs` (node, imports `src/lib/celebrate.js` pure part)

**Interfaces:**
- Produces: `playMood(effect, ms)` (canvas overlay, `pointer-events:none`, `aria-hidden`, removes itself, pauses when the tab is hidden); `shouldPlay({ mood, effects, reducedMotion, lastAt, now, gapMs = 10000 }) → boolean` (pure); `celebrate(kind = 'save')` reads the current mood/effects, checks `shouldPlay`, plays 2000 ms (`'open'` → 2500 ms).

- [ ] **Step 1: Write failing checks** in `fx-check.mjs`: `shouldPlay` false for CLASSIC, `effects:false`, `reducedMotion:true`, and when `now - lastAt < 10000`; true otherwise; five calls 1 s apart → only the first true (simulate by updating `lastAt` on true).
- [ ] **Step 2: Run** → FAIL (module missing).
- [ ] **Step 3: Implement** `celebrate.js` (`shouldPlay` + `celebrate`), `moodFx.js` (rain streaks, sun glow, petals, leaves, snow, twinkling stars, coloured from `--mood-rgb`; ~40 particles max; time-based so speed is the same on any frame rate). Hook `celebrate()` into the listed `onSuccess` handlers; `useMood` calls `celebrate('open')` once per browser session (`sessionStorage['kym:moodPlayed']`) when logged in.
- [ ] **Step 4: Run** `node fx-check.mjs` → pass.
- [ ] **Step 5: Browser check:** open the app (new tab) → effect once; reload in same tab → not again; add an expense → effect; add 5 expenses quickly → one effect; effects switch off → none; reduced motion (devtools emulation) → none; Classic → none; editing / deleting / ticking a to-do → none; no console errors; the effect never blocks clicks.
- [ ] **Step 6: Verify** lint + build + both check scripts. **Commit** `feat(ui): short weather effects for each mood`.

### Task 5: Docs

**Files:** `docs/PRD.md`, `docs/DATABASE.md`, `docs/API.md`, `README.md` (feature list, test count)

- [ ] **Step 1:** PRD: new row **F30 Mood themes** (✅) and as-built row; DECISION NEEDED rows: *Roles* ("Who are you?": student, salaried employee, freelancer; several allowed; features per role), *Loans and EMIs*, *Subscriptions* (yearly repeat + monthly total); §2 users widened to students and salaried employees (owner's decision, Dec 2026); F16 noted as a freelancer feature.
- [ ] **Step 2:** DATABASE.md `User.mood/effects/moodChosenAt` and the `Mood` enum; API.md `PATCH /api/auth/preferences` and the new `/me` fields.
- [ ] **Step 3: Final verification:** backend `npm test`; frontend `npm run lint`, `npm run build`; both check scripts. **Commit** `docs: mood themes`.
