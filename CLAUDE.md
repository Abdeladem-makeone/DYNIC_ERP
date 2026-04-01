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
npm run preview      # Preview production build

# Quality
npm run lint         # ESLint

# Testing
npm run test         # Run tests once (Vitest)
npm run test:watch   # Run tests in watch mode
```

## Architecture

**Full-stack ERP** for a Moroccan company (DYNIC Sarl).

### Request Flow

```
Browser → Vite (3001) → [/api proxy] → Express (3000) → Prisma ORM → SQLite (dev.db)
```

The Vite dev server proxies all `/api/*` requests to the backend at `localhost:3000`.

### Frontend (`src/`)

- **Entry:** `main.tsx` → `App.tsx` (Router + QueryClient + Toasts) → `Layout.tsx` (Sidebar + Header)
- **Routing:** React Router v6; each ERP module has its own directory under `src/pages/`
- **Modules:** `vente/` (CRM, quotes, orders), `finance/`, `production/`, `services/`, `productivite/`
- **UI:** shadcn/ui components in `src/components/ui/`, path alias `@` → `src/`
- **Data fetching:** TanStack React Query; queries target `/api` endpoints
- **Styling:** Tailwind CSS with CSS variable theming (dark mode via `.dark` class); custom palette defined in `tailwind.config.ts`

### Backend (`server/index.js`)

Express server with CORS + JSON middleware. Current endpoints:
- `GET /api/clients` — list all clients
- `POST /api/clients` — create a client

### Database (`prisma/`)

- `schema.prisma` — SQLite datasource, `Client` model
- `seed.js` — seeds Moroccan company sample data
- Run migrations: `npx prisma migrate dev`
- Run seed: `npx prisma db seed`
- Open Prisma Studio: `npx prisma studio`

### Key Config Files

| File | Purpose |
|------|---------|
| `vite.config.ts` | Dev server port, `/api` proxy, `@` alias, SWC plugin |
| `tailwind.config.ts` | Custom color tokens (primary, success, warning, etc.) and sidebar colors |
| `components.json` | shadcn/ui CLI settings (base color: slate) |
| `prisma/schema.prisma` | Database schema |
| `.env` | `DATABASE_URL=file:./dev.db` |

### TypeScript

Strict mode is **disabled**. Target: ES2020. Path alias: `@/*` → `./src/*`.
