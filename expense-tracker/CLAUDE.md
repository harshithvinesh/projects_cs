# expense-tracker

Personal finance dashboard for a consultant in India (SBI, Android): earnings from clients, expenses by category, and purchases, with SMS, statement and receipt import and AI-assisted categorizing.

- `frontend/`: React 19 + Vite (dev on :5173)
- `backend/`: Express 5 + Prisma 6 + PostgreSQL 16 (dev on :4000)
- Local run: `docker compose up`

## Project docs
@docs/PRD.md
@docs/AGENTS.md

Read when relevant: `docs/DESIGN.md` (UI), `docs/ARCHITECTURE.md` (structure, security, deploy), `docs/DATABASE.md` (models), `docs/API.md` (endpoints), `docs/DEPLOY.md` (going live, monitoring, maintenance), `SECURITY.md` (policy, accepted risks, incident plan).
Files in `deploy/projects_cs-root/` are copied to the root of the `projects_cs` GitHub repo on push (CI workflow, Dependabot, Render blueprint).
