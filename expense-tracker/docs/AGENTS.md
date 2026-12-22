# AGENTS: How to work in this repo (for AI agents and humans)

## Before changing anything
1. Read `docs/PRD.md` (what we're building) and the doc that covers your change: DESIGN (UI), ARCHITECTURE (structure, security), DATABASE (models), API (endpoints).
2. Look at the existing code in the area first. Reuse its patterns, helpers and components before adding new ones.
3. If the docs and the code disagree, say so and ask. Don't silently pick one. Update the doc in the same change when a decision changes.

## Scope
- One task per change. No unrelated refactors, renames or formatting changes.
- Don't invent features that aren't in the PRD. Mark anything unclear as `DECISION NEEDED:` and ask.
- **Ask before adding a dependency.** Say why, and why the existing stack can't do it.

## Structure and naming
- Backend modules live in `backend/src/modules/<name>/`: `<name>.routes.js`, `<name>.controller.js` (HTTP only), `<name>.service.js` (logic + Prisma), `<name>.schema.js` (zod), `<name>.test.js`.
- Shared backend helpers go in `backend/src/lib/`. Middleware goes in `backend/src/middleware/`.
- Frontend: `src/features/<feature>/` for screens, `src/components/ui/` for reusable pieces, `src/api/<module>.js` for API calls, `src/lib/` for formatting helpers.
- Files: `camelCase.js` for modules, `PascalCase.jsx` for components. API paths: plural nouns in kebab-case.

## Rules that must not be broken
- **Every database query on user data includes `userId`.** Records belonging to other users return 404.
- **Money is integer paise** in the database and the API. Convert only in the UI (`src/lib/money.js`).
- **Dates:** store UTC; work out days, weeks and months in Asia/Kolkata.
- **Validation:** every route has a zod schema used through the `validate` middleware.
- **Errors:** throw `AppError(code, status, message)`. Never send raw errors or stack traces to the client.
- **AI output** is always checked against a schema and saved as a *pending* ImportItem. Never write a Transaction straight from AI.
- **Secrets:** never commit `.env`, keys or tokens, and never print them in logs. Don't read `.env` files. Add new variable names to `.env.example` and `docs/ARCHITECTURE.md` §10.
- **No real personal or financial data** in seeds, tests, fixtures or screenshots. Use made-up SMS texts and names.

## Tests
- New service logic → unit tests. New endpoint → a Supertest test covering success, validation error, and **another user's record returns 404**.
- SMS and statement parsers: one test per format, using fake sample texts.
- Run before finishing: `npm test` and `npm run lint` in `backend/`, and `npm test`, `npm run lint` and `npm run build` in `frontend/`. Report failures honestly.

## Commits
- Small, conventional: `feat(ingest): parse SBI UPI debit SMS`, `fix(auth): require JWT_SECRET`, `docs: …`, `test: …`, `chore: …`.
- One logical change per commit. Don't commit generated files, `dist/` or `node_modules/`.
