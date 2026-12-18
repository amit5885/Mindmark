# Mindmark

Save links (tweets, YouTube videos, and more) as cards, share your collection,
and ask questions about what you saved.

## Layout

| Path | What it is |
|---|---|
| `apps/web` | The website: React + Vite + Tailwind |
| `apps/api` | The new API: NestJS + Drizzle + PostgreSQL (coming next) |
| `packages/*` | Code shared between apps (coming later) |
| `backend/` | The old Express API, kept until the new API replaces it |

## Requirements

- Node 24 (see `.nvmrc`)
- pnpm 10 (`corepack enable` picks the version from `package.json`)
- Docker, for the local database

## Getting started

```sh
pnpm install
cp .env.example .env   # optional: the defaults work for local development
pnpm db:up             # start PostgreSQL with pgvector, waits until it is ready
pnpm dev:web           # start the website at http://localhost:5173
```

## Scripts

| Command | What it does |
|---|---|
| `pnpm dev:web` | Run the website in development mode |
| `pnpm build` | Build every app |
| `pnpm typecheck` | Type-check every app |
| `pnpm lint` | Lint the whole repo with one shared config |
| `pnpm db:up` / `pnpm db:down` | Start / stop the local database (data is kept) |
| `pnpm db:logs` | Follow the database logs |
