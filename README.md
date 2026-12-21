# Mindmark

Save links (tweets, YouTube videos, and more) as cards, share your collection,
and ask questions about what you saved.

## Layout

| Path | What it is |
|---|---|
| `apps/web` | The website: React + Vite + Tailwind |
| `apps/api` | The API: NestJS + Drizzle + PostgreSQL |
| `packages/shared` | Input rules (Zod) and API response types, used by both apps |

## Requirements

- Node 24 (see `.nvmrc`)
- pnpm 10 (`corepack enable` picks the version from `package.json`)
- Docker, for the local database

## Getting started

```sh
pnpm install
cp .env.example .env                   # optional: the defaults work locally
cp apps/api/.env.example apps/api/.env # API settings; then fill in the secrets listed at its top
pnpm db:up                             # start PostgreSQL with pgvector
pnpm db:migrate                        # apply database migrations
pnpm dev:api                           # API at http://localhost:3000/api/v1
pnpm dev:web                           # website at http://localhost:5173
```

Check the API with `curl localhost:3000/api/v1/health`.

## Website

`apps/web` is React + Vite + Tailwind, with TanStack Query for API data.

- Calls the API at `/api/v1` on its own address. In development Vite forwards
  `/api` to `http://localhost:3000` (set `API_URL` to change it), so run
  `pnpm dev:api` and `pnpm dev:web` together.
- `src/api/client.ts` is the only place that calls the API. When the access
  token expires it refreshes the session once and retries, so users stay
  signed in for the whole 30-day session.
- Design: paper and ink, light and dark. Warm paper, ink-dark text, one deep
  teal for actions, and a marker yellow (`.marked`) for the few words worth
  highlighting; headings and card titles use the Newsreader serif, served
  by the site itself (no font service). Colors are named tokens in
  `src/index.css` (`bg-surface`, `text-muted`, `bg-accent`, ...); components
  use only those, so each looks right in both themes. The theme follows the
  system unless the user picks one (kept in localStorage); a small script in
  `index.html` applies it before the page draws.
- Building blocks are in `src/components/ui`: our own Tailwind components,
  with Radix underneath the dialog and menu (focus, keyboard, screen
  readers). Icons come from lucide-react; X and YouTube logos are in
  `src/components/icons`.
- Phones: below 1024 px wide the sidebar becomes a menu that slides in from
  the left (the button at the top left), and dialogs open as sheets along the
  bottom. A browser test checks this at phone size.
- Accessibility: colors meet WCAG AA contrast in both themes (text 4.5:1,
  field borders and the focus ring 3:1); `src/theme/contrast.test.ts` fails
  if a token change breaks that. Everything works with the keyboard alone,
  shows a focus ring, and the dashboard starts with a "Skip to cards" link;
  a browser test checks all three.
- `/` is the public front page: what Mindmark does, shown with static
  examples of the app's own cards and chat (every claim must be true of the
  app). Signed-in visitors go straight to `/dashboard`; unknown addresses
  lead to `/`. Sign-in and sign-up show a notebook panel beside the form on
  wide screens, and just the form on phones.
- Forms check input with the same shared rules as the API before sending.
- The dashboard lists cards 50 at a time ("Load more"), filtered by type or
  tag from the sidebar; the filter is kept in the address (`?type=youtube`,
  `?tag=ai`). Adding, editing or deleting a card refreshes the list and tags.
- **Ask AI** (`/chat`, in the sidebar) asks questions about your cards. The
  conversation lives only in the page (nothing saved; leaving starts over).
  Answers show as plain text; only http(s) links become clickable. Enter
  sends, Shift+Enter makes a new line. If the AI can't answer, the reason is
  shown with "Try again". Browser tests never call a real AI.
- **Share** on the dashboard turns the read-only link on or off and copies it.
  Visitors open `/share/<token>` without signing in. The page tells search
  engines not to index it and never sends its address (which holds the
  secret token) to other sites. When hosting it, also send these headers
  with the website's HTML: `Referrer-Policy: strict-origin-when-cross-origin`
  and `X-Robots-Tag: noindex`.
- YouTube cards play through youtube-nocookie.com. X's embed script loads only
  when a tweet card is on screen.
- `pnpm --filter @mindmark/web test` runs the component tests (no API needed:
  a fake API stands in for it).

## Shared package

`packages/shared` holds what the API and the website must agree on: the input
rules (e.g. "password 8 to 128 characters", "links must be http(s)"), the
link cleanup and type detection, and the shape of every API response. Both
apps import it as `@mindmark/shared`, so a rule changes in one place only.

It is compiled to `packages/shared/dist` (on `pnpm install`, and by every
root `pnpm` command before it runs). If you run an app's own scripts
directly, run `pnpm build:shared` first, or `pnpm dev:shared` to rebuild on
every change.

## API conventions

- Every route starts with `/api/v1`.
- Every error has the same shape:
  `{ "statusCode": 404, "error": "Not Found", "message": "..." }`, plus
  `details` when there is more to say (e.g. one entry per invalid field).
- The API refuses to start if its settings are invalid or the database is
  unreachable, and says why.
- Database changes are SQL migrations in `apps/api/drizzle`, generated from
  the schema with `pnpm db:generate --name=what_changed`, reviewed,
  committed, and applied on purpose with `pnpm db:migrate` (never
  automatically at startup).

## Sign-in

Routes under `/api/v1/auth`: `POST signup`, `POST signin`, `POST refresh`,
`POST logout`, `GET me`. Every other route requires sign-in unless it is
marked `@Public()`.

- Email + password. Passwords are hashed with Argon2id; 8 to 128 characters.
- Two httpOnly, SameSite=Strict cookies (Secure in production):
  `mm_access` (15 minutes, sent to `/api`) and `mm_refresh` (30 days, renewed
  on use, sent only to `/api/v1/auth`). Tokens never appear in response
  bodies, so page scripts can't read them.
- The website and API must be served from the same domain (in development,
  Vite forwards `/api` to the API); SameSite=Strict is the CSRF protection.
- Refresh tokens are stored hashed and replaced on every refresh; reusing an
  old one ends the session.
- Sign-in and sign-up are limited to `AUTH_RATE_LIMIT_PER_MINUTE` attempts
  per IP address (default 10), and sign-in also per email address, so
  password guessing stays slow even from many addresses. Behind proxies,
  `TRUST_PROXY` says how many there are, so the visitor's own address is
  used (see `apps/api/.env.example`).
- `JWT_ACCESS_SECRET` must be set (32+ characters); the API won't start
  without it.

## Cards

Routes under `/api/v1` (all require sign-in):

| Route | Does |
|---|---|
| `POST /contents` | Save a link: `{ url, title, type?, tags? }` |
| `GET /contents` | Your cards, newest first, 50 per page. `?tag=ai&type=youtube&cursor=...&limit=...` |
| `GET /contents/:id` | One card |
| `PATCH /contents/:id` | Change `title`, `type` and/or `tags` (tags are replaced) |
| `DELETE /contents/:id` | Delete a card |
| `GET /tags` | Your tags with how many cards each has |

- Only `http://` and `https://` links are accepted.
- The type is detected from the link (YouTube, X/Twitter, `.pdf` = document,
  otherwise article) unless you choose one.
- Saving a link you already saved answers 409 with `details.existingId`.
  Links are compared after cleanup: host case, `www.`, trailing `/`,
  `#fragment` and `utm_*` parameters are ignored.
- Another user's card answers 404, exactly like a card that doesn't exist.
- Paging uses `nextCursor` from the previous response; it never skips or
  repeats cards, even when cards are added in between.

## Sharing

Each user can share their whole collection, read-only, through one link.

| Route | Who | Does |
|---|---|---|
| `GET /share` | owner | Is sharing on, and the link's token |
| `POST /share` | owner | Turn sharing on (asking again keeps the same link) |
| `DELETE /share` | owner | Turn sharing off; the link stops working at once |
| `GET /shared/:token` | anyone | Owner's display name + cards, paged and filterable like `GET /contents` |

- Tokens are 32 random URL-safe characters (192 bits), so they can't be guessed.
- Turning sharing off and on again makes a new token; the old link stays dead.
- Visitors never see the owner's email or account id.
- Shared pages are sent with `Cache-Control: no-store` (so turning sharing
  off isn't undone by a cache) and `X-Robots-Tag: noindex`.

## Ask AI about your cards

`POST /chat` (signed in) with `{ "messages": [{ "role": "user", "content": "..." }] }`
answers `{ "reply": "...", "finish": "complete" | "cut_off" | "declined" }`.

- Chats aren't saved: the browser sends the whole conversation each time
  (questions and answers take turns, ending with a question; at most 40
  messages of 4,000 characters).
- With each question the API sends the AI the user's newest 2,000 cards
  (title, link, type, tags, date saved) and nobody else's. The AI hasn't read
  the pages behind the links.
- Which AI: `AI_PROVIDER` (see `apps/api/.env.example`).
  - `gemini` (default, for development): Google's free tier, model
    `gemini-3.5-flash-lite`, key `GEMINI_API_KEY` from Google AI Studio.
    Free limits are set by Google and change; on the free tier Google may use
    what it's sent to improve its products, so don't use it for real users.
  - `anthropic`: Claude, model `claude-haiku-5-5` (about $0.002 a question
    with 500 cards; the cards are cached between questions). Credentials:
    `ant auth login` on your own machine, `ANTHROPIC_API_KEY` on a server.
  - `AI_MODEL` picks another model of the chosen provider.
  - Both are behind one small interface (`src/chat/chat-model.ts`); adding
    another AI is one new file.
- Each user may ask `CHAT_RATE_LIMIT_PER_MINUTE` (10) questions a minute;
  more get 429. Without credentials everything else works and chat answers
  503 "not set up"; other AI failures are 503 too, with a plain reason.
- Tests use a fake model (`test/chat.e2e-spec.ts`), so they cost nothing.

## Database

Tables live in `apps/api/src/database/schema`. The database itself enforces
the important rules (unique emails, a card's tags belong to the same user,
one share link per user, ...), so bad data is refused even if app code has
a bug.

| Table | Holds |
|---|---|
| `users` | email (lowercase, unique), display name, password hash |
| `contents` | saved links shown as cards: type, title, URL |
| `tags` | each user's own tags (unique per user, ignoring case) |
| `content_tags` | which card has which tag |
| `share_links` | the public share token, at most one per user |
| `sessions` | one row per signed-in device; refresh token hashes only |

Deleting a user deletes everything they own. Deleting a tag removes it from
cards; deleting a card removes its tag links. Deletes are permanent.

## Tests

`pnpm test:e2e` runs against a separate database, `mindmark_test`
(`TEST_DATABASE_URL` in `apps/api/.env`). Each run drops and recreates it from
the migrations, so your development data is never touched. The tests refuse
to run if the database name does not end in `_test`.

`pnpm test:browser` clicks through the whole app in a real Chromium (Playwright):
sign up, cards, filters, staying signed in after the access token expires,
and sharing. It starts its own API (port 3100) and website (port 5174) on a
fresh `mindmark_browser_test` database (`BROWSER_TEST_DATABASE_URL` to change
it), so it can run next to the dev servers. Pages can't reach the internet
during these tests. The first time, install the browser with
`pnpm --filter @mindmark/web exec playwright install chromium`.

## Deploying

The website goes on **Vercel**, the API on **Render**, the database on
**Neon** (Postgres with pgvector). Vercel forwards `/api/*` to the API
(`apps/web/vercel.json`), so the browser sees one site, which the
SameSite=Strict sign-in cookies need. Secrets are typed only into each
service's dashboard, never into the repository.

1. **Database (Neon).** Create a project in the region nearest the API
   (Render's Oregon region: AWS US West 2). Copy its connection string (the
   direct one, not "pooled"; it ends in `sslmode=require`).
2. **Tables.** From your machine, apply the migrations to it once:
   `DATABASE_URL='<Neon connection string>' pnpm db:migrate`. Real
   environment variables win over `apps/api/.env`. Do this again whenever
   a new migration is added, before deploying the code that needs it.
3. **API (Render).** New > Blueprint > this repository. Render reads
   `render.yaml`, makes a random `JWT_ACCESS_SECRET`, and asks for
   `DATABASE_URL` (paste Neon's) and `GEMINI_API_KEY` (optional). When it is
   live, `https://<service>.onrender.com/api/v1/health` answers.
4. **Website (Vercel).** Add New > Project > this repository, with Root
   Directory `apps/web`; `vercel.json` sets the rest. Add the environment
   variable `ENABLE_EXPERIMENTAL_COREPACK=1`, so Vercel uses the pnpm
   version in `package.json`. If Render named the service other than
   `mindmark-api`, change the address in `vercel.json` first.
5. **Check.** Open the Vercel address, sign up, add a card, reload (still
   signed in), log out.

Notes:
- On Render's free plan the API sleeps after about 15 idle minutes; the next
  visit waits about a minute while it wakes. Rate limits are kept in memory,
  which is right for one always-on server but resets when it sleeps.
- `TRUST_PROXY=2` in `render.yaml` assumes the path Vercel > Render. Requests
  sent straight to the onrender.com address can fake their IP address; the
  per-email sign-in limit still protects accounts.
- Before real users: set `AI_PROVIDER=anthropic` and `ANTHROPIC_API_KEY` in
  Render (Google's free tier may use what it's sent).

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
| `pnpm test:browser` | Browser tests of the whole app (needs `pnpm db:up`) |
| `pnpm db:generate` | Create a migration from schema changes |
| `pnpm db:migrate` | Apply pending migrations |
| `pnpm db:up` / `pnpm db:down` | Start / stop the local database (data is kept) |
| `pnpm db:logs` | Follow the database logs |
