# Installable App (PWA) Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Make Know Your Money installable from Chrome on Android. It gets the Notebook icon, opens full screen on the Overview, has two home-screen shortcuts, and Settings gets an *Install the app* button.

**Architecture:** Everything is static files plus a few frontend changes:
- a web app manifest and PNG icons in `frontend/public/`, made once from an HTML icon source using the Mac's Chrome in headless mode;
- a startup listener that keeps Chrome's install offer for the Settings button;
- the app shell turning `?add=expense|session` into the existing Quick add modes.

There is no backend change and no service worker unless Task 1's check says one is required.

**Tech Stack:** React 19 + Vite (`frontend/public` is served as-is), Vercel static hosting.

**Spec:** `docs/superpowers/specs/2026-12-10-installable-app-design.md`

## Global Constraints

- No new dependencies. Icons are made with `/Applications/Google Chrome.app` headless (`--screenshot`) and committed as PNGs.
- Icon colours: paper `#f1f0ec`, ink `#0a0a0a` (italic Instrument Serif *K*), margin line `#7fa8dc`. Flat: no glows or gradients.
- Manifest values:
  - `name` "Know Your Money", `short_name` "KYM", `id` "/"
  - `start_url` "/", `scope` "/", `display` "standalone"
  - `background_color` and `theme_color` `#0a0a0a`
- Nothing on the phone stores money data. No service worker caching, and no offline mode.
- The frontend has no test runner. Pure logic goes in `src/lib/` and is checked with a `node --input-type=module -e` assertion script. UI is checked in the browser.
- Before finishing: `npm run lint` and `npm run build` in `frontend/`.

## Review Focus

1. **Chrome fires its install offer before Settings is open.** The button must still work, so the listener is attached at startup (`main.jsx`), not in the Settings component. Checked in Task 4 by reading where the listener lives.
2. **The app is already installed and running full screen.** The Settings card says "Installed" and shows no button. Task 4 check: emulate `display-mode: standalone` in the browser.
3. **The manifest is rewritten to `index.html` by Vercel's SPA rewrite.** It must be served as JSON with the right type. Task 5 check: `curl -I` the live `/manifest.webmanifest`.
4. **`/?add=foo`, or `?add=` on a signed-out visit.** An unknown value does nothing and the parameter is cleared. Task 3 node assertions.
5. **A stale app after a deploy.** With no service worker this can't happen. If Task 1 adds a worker, it must have no `fetch` handler. Checked in the final review.

---

### Task 1: Confirm Chrome's install rules, then make the icons

**Files:** create `docs/design/app-icon.html` (the icon source, committed); create `frontend/public/icons/icon-192.png`, `icon-512.png`, `icon-maskable-512.png`, `apple-touch-icon.png` (180), `favicon-32.png`; delete `frontend/public/favicon.svg` (the Vite default; first check with `grep -rn favicon.svg frontend/src frontend/index.html` that nothing else uses it).

- [ ] **Step 1:** Check Chrome's current installability criteria on web.dev or developer.chrome.com (for example "What does it take to be installable"). Record in the ledger whether a service worker is required on Android Chrome today. If one is, rule to add `frontend/public/sw.js` with an `install`/`activate` that does nothing and **no** `fetch` listener, registered in `main.jsx`.
- [ ] **Step 2:** Write `docs/design/app-icon.html`:
  - it loads Instrument Serif from Google Fonts and draws the demo's Notebook icon on a square page;
  - a `?size=N&mask=1` query sets the size;
  - in mask mode, the K and the margin line sit inside the central 80% safe zone and the paper fills the whole square.
- [ ] **Step 3:** Render each PNG. Example: `"/Applications/Google Chrome.app/Contents/MacOS/Google Chrome" --headless --hide-scrollbars --window-size=512,512 --virtual-time-budget=3000 --screenshot=frontend/public/icons/icon-512.png "file://$PWD/docs/design/app-icon.html?size=512"`. Expected: each file exists and `sips -g pixelWidth -g pixelHeight` reports the right size.
- [ ] **Step 4:** Look at `icon-512.png` and `icon-maskable-512.png` (Read tool) to check the K is the serif italic, not a fallback font. Then commit: `feat(app): Notebook app icon and icon source`.

### Task 2: Manifest and `index.html`

**Files:** create `frontend/public/manifest.webmanifest`; modify `frontend/index.html`.

- [ ] **Step 1:** Write the manifest:
  - Use the Global Constraints values.
  - Icons:
    - `icon-192.png` (192, purpose `any`)
    - `icon-512.png` (512, `any`)
    - `icon-maskable-512.png` (512, `maskable`)
  - `shortcuts`:
    - `{ name: "Add expense", short_name: "Expense", url: "/?add=expense", icons: [192] }`
    - `{ name: "Add session", short_name: "Session", url: "/?add=session", icons: [192] }`
  - `description`: "Your earnings, spending and budget in one place."
- [ ] **Step 2:** In `index.html`:
  - replace the SVG favicon link with `<link rel="icon" type="image/png" sizes="32x32" href="/icons/favicon-32.png">`;
  - add `<link rel="manifest" href="/manifest.webmanifest">`, `<link rel="apple-touch-icon" href="/icons/apple-touch-icon.png">` and `<meta name="mobile-web-app-capable" content="yes">`;
  - keep the existing `theme-color`.
- [ ] **Step 3:** `npm run build`. Expected: `dist/manifest.webmanifest` and `dist/icons/*.png` exist, and `node -e "JSON.parse(require('fs').readFileSync('dist/manifest.webmanifest'))"` doesn't throw.
- [ ] **Step 4:** Browser check on :5173: `fetch('/manifest.webmanifest').then(r => r.json())` returns the manifest, and each icon URL returns 200. Commit: `feat(app): web app manifest with icons and shortcuts`.

### Task 3: Home-screen shortcuts open Quick add

**Files:** create `frontend/src/lib/shortcuts.js`; modify `frontend/src/components/layout/AppShell.jsx`.

**Interfaces:** `addModeFromSearch(search: string) => 'EXPENSE' | 'CONSULTATION' | null`. `'?add=expense'` gives `EXPENSE`, `'?add=session'` gives `CONSULTATION`, and anything else gives `null`.

- [ ] **Step 1:** Write the assertion script (run from `frontend/`). It imports `./src/lib/shortcuts.js` and asserts:
  - `?add=expense` gives `EXPENSE`; `?add=session` gives `CONSULTATION`;
  - `?add=foo`, `''` and `?x=1` give `null`;
  - `?add=EXPENSE` (wrong case) gives `null`.

  Run it. Expected: it fails because the module is missing.
- [ ] **Step 2:** Implement the module. Then in `AppShell` add a mount effect:
  - read `location.search` with `useLocation`;
  - if there is a mode, call `setQuickAdd(mode)` and `navigate({ search: '' }, { replace: true })`;
  - if `add` is present but unknown, still clear it.
- [ ] **Step 3:** Run the assertion script: it passes. Browser check: `/?add=expense` opens Quick add on Expense and the URL becomes `/`. Commit: `feat(app): home-screen shortcuts open Quick add`.

### Task 4: *Install the app* in Settings

**Files:**
- create `frontend/src/lib/install.js`;
- modify `frontend/src/main.jsx` (call `listenForInstall()` before render);
- modify `frontend/src/features/settings/SettingsPage.jsx` (an `InstallCard` before `ExportCard`).

**Interfaces:**
- `listenForInstall(): void`: keeps the `beforeinstallprompt` event (`preventDefault()` it) and clears it on `appinstalled`.
- `useInstall(): { canInstall: boolean, installed: boolean, install(): Promise<'accepted'|'dismissed'|null> }`, built on `useSyncExternalStore`.
- `installed` is `matchMedia('(display-mode: standalone)').matches`, or it becomes true after `appinstalled`.

- [ ] **Step 1:** Implement `install.js` and wire `listenForInstall()` into `main.jsx`.
- [ ] **Step 2:** `InstallCard` (Card with title "Install the app", lucide `Smartphone` icon):
  - When `installed`: "Installed. Open it from your home screen."
  - When `canInstall`: the text "Open Know Your Money from your home screen, full screen, like any other app." and a button **Install the app** that calls `install()`.
  - Otherwise: "On Android, open this site in Chrome and choose *Install app* from the ⋮ menu." and no button.
- [ ] **Step 3:** `npm run lint && npm run build` are clean. Browser check on Settings:
  - the default state shows the Chrome tip;
  - dispatching a fake `beforeinstallprompt` (`Object.assign(new Event('beforeinstallprompt'), { prompt(){}, userChoice: Promise.resolve({outcome:'dismissed'}) })`) shows the button.

  Commit: `feat(settings): Install the app card`.

### Task 5: Docs and the live check

- [ ] **Step 1:** Docs:
  - PRD §3 gets a row "Installable app (F24, install part)" with its files; the F24 requirement row is marked "install built, share target with F7/F9".
  - DESIGN gets the app icon (colours, source file) and the Settings card.
  - ARCHITECTURE gets the deploy note that `manifest.webmanifest` and `/icons` are static files from `public/`.

  Commit: `docs: installable app in the PRD, design and architecture docs`.
- [ ] **Step 2 (after the owner asks to push):**
  - `curl -sI https://know-your-money-iota.vercel.app/manifest.webmanifest`: expect 200, with a JSON or manifest content type (not `text/html`).
  - `curl -s .../manifest.webmanifest | head -c 80` starts with `{`.
  - If it's HTML, rule a `headers`/`rewrites` fix in `frontend/vercel.json`.
