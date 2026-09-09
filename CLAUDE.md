# CLAUDE.md

This file provides guidance to Claude Code (claude.ai/code) when working with code in this repository.

## Commands

```bash
# Development
npm run dev          # Frontend only (Vite, port 3001)
npm run dev:full     # Frontend + backend concurrently
npm run server       # Backend only (Express, port 3000)

# Build
npm run build        # Production build → dist/

# Database
npx prisma migrate dev   # Run migrations
npx prisma db push       # Push schema without migration
npx prisma db seed       # Seed admin user
npx prisma studio        # Open Prisma Studio

# Quality
npm run lint              # ESLint
npm run test              # Vitest (all)
npm run test:security     # JWT + role tests (server must be running)
npm run test:negative     # Validation error tests (server must be running)
npm run test:robustness   # Resilience tests (server must be running)
npm run test:api          # All API tests combined
npm run test:e2e          # Full flow integration test (curl-based)
npm run test:ui           # Playwright browser tests (server + frontend must run)
npm run test:ui:headed    # Playwright with visible browser

# Playwright setup (first time)
npx playwright install chromium
```

### Test Architecture
- **`server/tests/helpers.mjs`** — shared auth, fetch helpers, cleanup utilities
- **`server/tests/security.test.mjs`** — 401/403 enforcement on every protected route
- **`server/tests/negative.test.mjs`** — validation errors, business rule violations
- **`server/tests/robustness.test.mjs`** — malformed payloads, timeouts, concurrency
- **`tests/e2e/workflow.spec.ts`** — Playwright: full UI workflow (client→devis→facture)
- **`tests/e2e/auth.setup.ts`** — Playwright: login once, save session to `.auth/`

API tests require `npm run server` running on port 3000.
Playwright tests require `npm run dev:full` (both ports 3000 and 3001).

### Logging
- Requests: colored stdout via `server/src/utils/logger.js`
- Errors: structured JSON → `logs/error.log` (gitignored)
- 4xx requests → written to `error.log` as `warn`, 5xx as `error`

## Architecture

**Full-stack ERP** for a Moroccan company (DYNIC Sarl). PostgreSQL on Supabase.

### Request Flow

```
Browser → Vite (3001) → [/api proxy] → Express (3000) → Prisma ORM → Supabase PostgreSQL
```

### Backend (`server/`)

Structure: `server/src/{routes,controllers,services,middleware,utils}/`

**Routes registered in `server/src/app.js`:**
- `/api/auth` — login, refresh, logout, /me
- `/api/dashboard` — KPIs, chart data, activity (requires JWT)
- `/api/clients` — CRM CRUD (requires JWT + `crm` permission)
- `/api/factures` — Invoice CRUD + payments (requires JWT + `finance` permission)
- `/api/projets` — Project CRUD (requires JWT + `projets` permission)
- `/api/produits` — Product catalogue CRUD (requires JWT + `stock` permission)
- `/api/stock` — Stock levels + movements (requires JWT + `stock` permission)
- `/api/employes` — Employee CRUD + presences (requires JWT + `equipe` permission)
- `/api/interventions` — Intervention CRUD + SAV tickets (requires JWT + `services` permission)
- `/api/preferences` — User preferences GET/PUT (JWT only — per-user)
- `/api/company` — Company settings GET/PUT (PUT requires `parametres` write)
- `/api/users` — User management CRUD (requires `parametres` write)
- `/api/upload/logo` — Logo upload POST, accepts `{ data: "<base64 dataURL>" }`, returns `{ url }`

**Auth flow:** JWT access token (15min, sessionStorage) + refresh token (7d, httpOnly cookie in `sessions` table).

**Middleware chain:** `verifyJWT` → `checkRole(module, minLevel)` → controller.

### Frontend (`src/`)

- **API client:** `src/lib/api.ts` — `apiFetch` (returns Response, auto-injects Bearer token), `apiGet/apiPost/apiPut/apiDelete` (typed, auto-parsed JSON)
- **Data rule:** ❌ No hardcoded data. All data via `useQuery` + `/api` endpoints.
- **Routing:** React Router v6; `<ProtectedRoute>` wraps all authenticated pages.
- **UI:** shadcn/ui in `src/components/ui/`, path alias `@` → `src/`
- **Static data files** in `src/data/` are **legacy** — do NOT add to them; replace their usage with API calls.

### Database (`prisma/schema.prisma`)

PostgreSQL, 30+ models. Key models:
- **Auth:** `User` (UUID), `Session`, `Role` (permissions JSON), `UserPreferences` (theme/language/notifications)
- **Config:** `Company` (singleton — infos légales, fiscalité, mentions, SMTP)
- **CRM:** `Client`, `Devis`, `Commande`
- **Finance:** `Facture`, `Paiement`, `Depense`
- **Stock:** `Produit`, `Stock`, `MouvementStock`, `Achat`
- **Services:** `Intervention`, `SupportTicket`
- **Projets:** `Projet`, `Tache`, `Temps`
- **Équipe:** `Employe`, `Presence`
- **Analytics:** `KpiDaily`, `KpiMonthly`, `ActivityLog`

`Employe.actif` (Boolean) — not `statut`. `Stock` is a separate model linked to `Produit`.

### Key Config Files

| File | Purpose |
|------|---------|
| `vite.config.ts` | Dev server port, `/api` proxy, `@` alias |
| `.env` | `DATABASE_URL`, `DIRECT_URL`, `JWT_SECRET`, `JWT_REFRESH_SECRET`, `ALLOWED_ORIGINS` |
| `prisma/seed-admin.js` | Seeds admin user (admin@dynic.ma / Admin@2026) |

### TypeScript

Strict mode **disabled**. Path alias: `@/*` → `./src/*`.

## Design skills

Project skills in `.claude/skills/` — consult the relevant ones during any UI design, restyle, or component work:

| Skill | Use for |
|-------|---------|
| `vercel-web-guidelines` | MUST/SHOULD/NEVER rules for a11y, UX, perf, form & interaction details. Apply while writing UI; use as a review checklist. |
| `taste-frontend` | Anti-slop direction: read the brief, set the design dials, avoid templated/AI-default aesthetics. Reach for this first when starting a page. |
| `image-to-code` | A screenshot / mockup / Figma frame must be turned into faithful frontend, or a visually important hero/landing/marketing section is being designed. |
| `awesome-design-md` | A concrete token set (color roles, type scale, states, elevation) is needed, or the user wants a UI to "look like `<brand>`" (Linear / Vercel / Supabase bundled). |
| `ai-image-generator` | Generate hero images, icons, OG images, illustrations via Gemini / GPT APIs (requires `GEMINI_API_KEY` / `OPENAI_API_KEY`). |
