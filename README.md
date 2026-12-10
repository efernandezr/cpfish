# Deep Harvest

A browser game for Syngenta's Global Digital Marketing (GDM) Year End Report.
Players log in with a work email, join a team, and steer a small sub through an
aquarium tank themed on farming and digital marketing. They find 5 hidden
pieces, each opening a short team video, and collect rings, Golden Eggs and
quiz answers on the way. Scores go to a player board and a team board.
Content is Syngenta Internal.

## How it fits together

```
 Browser                          One origin (static files + /api/*)
┌──────────────────────┐        ┌───────────────────────────────────┐      ┌──────────┐
│ Game (Three.js, Vite)│  files │ Static: game bundle, models,      │      │          │
│ admin.html, team.html│ <───── │  brand images, videos             │      │ Postgres │
│                      │  JSON  │ Functions in api/ (Node 22)       │ ───> │          │
│                      │ <────> │  auth, teams, runs, boards, admin │      │          │
└──────────────────────┘        └───────────────────────────────────┘      └──────────┘
```

- **Static files** (`public/`, built by `pnpm build` into `dist/`): the game,
  the admin and team pages, models, brand images, the team videos and the
  intro video.
- **Functions** (`api/`): each file exports `GET` or `POST` handlers that take
  a standard web `Request` and return a `Response`. Shared code is in
  `api/_lib/`. The game calls them on its own origin (`/api/...`), and the
  session cookie is `HttpOnly; Secure; SameSite=Lax`, so the static files and
  the functions must be served from one domain.
- **Database**: Postgres through `pg`. The schema is the numbered SQL files in
  `db/migrations/`, applied by `pnpm db:migrate` (`scripts/db-migrate.js`).
- **Shared rules and config** (`shared/`): scoring, limits and every tunable
  number, used by both the game and the functions.

The full block map is `docs/system-map.md`.

## Hosting today

Vercel serves the static files and the functions (`vercel.json`; the
`vercel-build` script runs the migrations, then the build). Production data is
on Neon Postgres. The only Vercel-specific code is `attachDatabasePool` in
`api/_lib/db.js` and the `VERCEL_ENV` check in `scripts/db-migrate.js`.

## Environment variables

| Name | What |
| --- | --- |
| `DATABASE_URL` | Postgres connection string |
| `DATABASE_URL_UNPOOLED` | Optional direct connection for migrations (when `DATABASE_URL` goes through a pooler) |
| `ADMIN_KEY` | Organizer key for `GET /api/report.csv` from a terminal |
| `ADMIN_EMAILS` | Comma-separated accounts that become admins, beside the owners in `config.accounts.ownerEmails` (admins on every host with no setup) |

Copy `.env.example` to `.env.local` for local work. Never commit real values.

## Run it locally

Needs Node 22, pnpm and Docker.

```bash
nvm use
pnpm install
pnpm db:up && pnpm db:migrate
pnpm dev:full     # game + functions + database at http://localhost:3000
pnpm test
```

`pnpm dev` runs the game alone at `http://localhost:5173` (every run is a
practice run).

## Docs

- `docs/system-map.md`: the blocks and their connections
- `docs/organizer-playbook.md`: the report, hiding a name, flagging a run
- `docs/brand-palette.md`: the colors the screens use
- `public/credits.txt`: third-party models and logos with their licenses
