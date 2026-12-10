# Installable app (PWA) — short design

Status: draft, waiting for approval · 2026-12-10 · PRD: F24 (installable app; the share-target half stays with F7/F9)

## Why
The owner wants to **open Know Your Money like an app on the phone** (Android, Chrome). Nothing about offline use or SMS capture.

## What it is
Install once from Chrome, and the app gets its own home-screen icon. It opens full screen (no address bar), straight to the Overview, signed in as before. It is the same code as the website, so every push updates the app too.

Demo the owner saw: `docs/design/mood-demos/app-install.html`. **Icon picked: Notebook.** That is ruled paper (`#f1f0ec`) with an ink italic serif *K* (`#0a0a0a`, Instrument Serif) and a vertical margin line in the blue tint shown in the demo (`#7fa8dc`).

## Approaches
- **Installable web app (picked).** A manifest, icons, and an install button. There is no second codebase and no Play Store, and updates are instant.
- Native Android app (dropped). It would need a second codebase and the Play Store. It only helps with SMS reading, which the owner didn't ask for and Google Play restricts anyway.
- A wrapped web view (TWA) from the Play Store (dropped). It's the same app inside a store listing, with no benefit for "open it like an app".

## Goals
- `manifest.webmanifest`:
  - name "Know Your Money", short_name "KYM"
  - `start_url: "/"`, `scope: "/"`, `display: "standalone"`
  - `background_color` and `theme_color` `#0a0a0a`
  - icons 192 and 512 PNG, plus a 512 "maskable" one with the K inside the safe zone
  - two shortcuts: *Add expense* (`/?add=expense`) and *Add session* (`/?add=session`)
- `index.html`:
  - link the manifest and an `apple-touch-icon`
  - replace the default Vite favicon with the Notebook icon (SVG)
- The app shell opens the Quick add in the right mode when it gets `?add=expense|session`, then clears the parameter.
- An **Install the app** button in Settings, shown only when Chrome offers an install (`beforeinstallprompt`). It says "Installed" once the app is running as an installed app.
- The demo account can install it too, because nothing is saved to the account.

## Non-goals
- No offline mode and no caching of money data on the phone. The PRD's offline state is a separate piece of work.
- No push notifications (F27), share target (F24's second half), app lock, or Play Store listing.

## Anti-goals
- A stale app after a deploy. The app must always load the newest build.
- Any amount, name or API response stored on the phone by the app layer.
- Glows, gradients or new art styles in the icon.

## Constraints
- No new dependencies. PNG icons are made once from the SVG with the Chrome already on this Mac (`--headless --screenshot`) or a browser screenshot, and committed as files.
- Service worker: Chrome currently installs without one. The builder checks this against current Chrome docs. If a worker turns out to be needed, it is the smallest one possible: no fetch caching, network only.
- Dark and light themes. The splash uses `background_color`, which is fine for both.
- Vercel must serve `manifest.webmanifest` with the right content type. The builder checks this on the deploy.

## Left to the builder
The exact Settings copy and where the button sits; icon file names; how `?add=` is parsed (reuse the existing Quick add modes `EXPENSE` and `CONSULTATION`).

## Docs
PRD §3 gets an "Installable app" row (F24, install part built), with F24 marked partly built. DESIGN gets the icon and the Settings button. ARCHITECTURE: deploy notes, if headers are needed.
