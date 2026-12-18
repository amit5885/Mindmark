# Mindmark

Save links (tweets, YouTube videos, and more) as cards, share your collection,
and ask questions about what you saved.

## Layout

| Path | What it is |
|---|---|
| `apps/web` | The website: React + Vite + Tailwind |
| `apps/api` | The new API: NestJS + Drizzle + PostgreSQL |
| `packages/*` | Code shared between apps (coming later) |
| `backend/` | The old Express API, kept until the new API replaces it |

## Requirements

- Node 24 (see `.nvmrc`)
- pnpm 10 (`corepack enable` picks the version from `package.json`)
- Docker, for the local database

## Getting started

```sh
pnpm install
cp .env.example .env                   # optional: the defaults work locally
cp apps/api/.env.example apps/api/.env # API settings (database URL, port)
pnpm db:up                             # start PostgreSQL with pgvector
pnpm db:migrate                        # apply database migrations
pnpm dev:api                           # API at http://localhost:3000/api/v1
pnpm dev:web                           # website at http://localhost:5173
```

Check the API with `curl localhost:3000/api/v1/health`.

## API conventions

- Every route starts with `/api/v1`.
- Every error has the same shape:
  `{ "statusCode": 404, "error": "Not Found", "message": "..." }`, plus
  `details` when there is more to say (e.g. one entry per invalid field).
- The API refuses to start if its settings are invalid or the database is
  unreachable, and says why.
- Database changes are SQL migrations in `apps/api/drizzle`, generated from
  the schema with `pnpm db:generate`, reviewed, committed, and applied on
  purpose with `pnpm db:migrate` (never automatically at startup).

## Scripts

| Command | What it does |
|---|---|
| `pnpm dev:web` | Run the website in development mode |
| `pnpm dev:api` | Run the API in development mode (restarts on change) |
| `pnpm build` | Build every app |
| `pnpm typecheck` | Type-check every app |
| `pnpm lint` | Lint the whole repo with one shared config |
| `pnpm test` | Unit tests (no database needed) |
| `pnpm test:e2e` | End-to-end API tests (needs `pnpm db:up`) |
| `pnpm db:generate` | Create a migration from schema changes |
| `pnpm db:migrate` | Apply pending migrations |
| `pnpm db:up` / `pnpm db:down` | Start / stop the local database (data is kept) |
| `pnpm db:logs` | Follow the database logs |
