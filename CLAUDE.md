# CPFish: Deep Harvest

Deep Harvest (CPFish is the repo's working name) is a browser game for
Syngenta's Global Digital Marketing (GDM) Year End Report. Players steer a
small sub through one aquarium tank, find 5 hidden pieces, and watch one short
team video per piece. Scores go to a player board and a team board. Owner:
Enrique Fernandez. Content is Syngenta Internal.

`README.md` is the overview for people; `docs/system-map.md` is the map of the
blocks and their connections. A git-ignored `CLAUDE.local.md`, when present,
holds the session handoff (status, plans); read it first.

## Stack and commands

Three.js + Vite (JavaScript ES modules, no TypeScript), Vitest, serverless
functions in `api/` (standard `Request` in, `Response` out), Postgres (Neon in
production; locally Docker on port 5434), pnpm. Use Node 22: run `nvm use`
(it reads `.nvmrc`); fresh shells may start on an older Node, so prefix
commands with `export PATH="$HOME/.nvm/versions/node/v22.23.1/bin:$PATH" &&`
when needed.

- `pnpm dev`: game only, `http://localhost:5173` (`?debug` for frame rate and
  draw calls, `?low` to force low detail)
- `pnpm test`: all tests (the API tests need the local database)
- `pnpm db:up`, then `pnpm db:migrate`: the local Docker database and its
  tables (`db/migrations/`, applied in order, each once)
- `pnpm dev:full`: game plus functions plus local database at
  `http://localhost:3000`, with `.env.local` loaded (copy `.env.example`)
- `http://localhost:3000/admin.html`: the admin page (log in with an account
  listed in `ADMIN_EMAILS`); `/team.html`: the team page
- `pnpm build`, then `pnpm preview`: production bundle at `http://localhost:4173`

## Working rules

- Explain work to Enrique in systems terms (his global
  `~/.claude/communication/systems-brief.md`): outcome, then blocks and
  connections, then internals only when he must act.
- No em dashes or en dashes anywhere: UI copy, code comments, docs, commits.
- Every tunable number goes in `shared/config.js`. The API imports it too.
- Rule modules in `src/game/` stay pure (no Three.js, no DOM) and unit tested.
  Scene modules in `src/scene/` only draw.
- Every user-facing string goes through `src/ui/copy.js`, which builds it from the dictionaries in `src/ui/lang/` (English, Spanish, Portuguese (Brazil)); English is the fallback; new strings go into all three dictionaries at once.
- Rocks, landmarks, the barn, silo and fence have colliders
  (`src/game/collision.js`); keep the collider tests green when placements
  change. Change `src/game/game.js` by editing the current file.
- Update `docs/system-map.md` in the same commit as any change that adds,
  removes or rewires a block.
- Never commit a key, a password or a database URL. Secrets live in the
  hosting platform's environment variables and in `.env.local` (git-ignored).
- Ask Enrique before anything that changes hosting settings, costs money,
  deploys, or installs an integration. Once he approves a production deploy in
  chat, Claude runs it itself; if the session refuses, the command goes to him.
- GitHub always holds what production serves. Every production deploy starts
  with `pnpm sync:github` (refuses uncommitted work, pushes `plan-2`,
  fast-forwards `main` to it and pushes `main`), then
  `vercel deploy --prod --yes`. In his own terminal Enrique runs
  `pnpm deploy:prod`, which does both.
- Two functions are Enrique's to write: `scoreRun` in `shared/scoring.js` and
  `flagReason` in `api/_lib/flag-run.js`. Prepare the file, signature and
  tests, then hand them over.
- Commit messages end with the Co-Authored-By trailer the session provides.
