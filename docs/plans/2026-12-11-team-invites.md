# Player-made teams, invite links and team totals: Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Any player can create a team or join one from a link any member shares, can leave at any time, and teams rank by the sum of their members' best dives.

**Architecture:** One additive migration (invite code, player-made mark, joined-at time). Pure rules in `shared/invite-code.js`, `api/_lib/ranking.js` and `src/game/invite.js`; four new actions on the existing team functions; the game keeps a `?join=` code through Log in and shows an invite card; every link is built from `window.location.origin`.

**Tech Stack:** JavaScript ES modules, Vite, Vitest, Postgres (`pg`), serverless functions (`Request` in, `Response` out).

**Spec:** `docs/specs/2026-12-11-team-invites-design.md` (approved by Enrique 2026-12-11). Read it before any task.

## Global Constraints

- Branch `team-invites`. Nothing merges into `plan-2` or `main`, nothing is pushed or deployed, without Enrique's word.
- Node 22: prefix shell commands with `export PATH="$HOME/.nvm/versions/node/v22.23.1/bin:$PATH" &&`.
- API tests need the local database: `pnpm db:up` (Docker, port 5434; `open -a Docker` first if it is down), then `pnpm db:migrate`.
- No em dashes or en dashes anywhere: copy, comments, docs, commits.
- Every tunable number in `shared/config.js`; every user-facing string in `src/ui/copy.js`, English.
- Rule modules in `src/game/` and `shared/` stay pure (no DOM, no pg) and unit tested.
- `scoreRun` (`shared/scoring.js`) and `flagReason` (`api/_lib/flag-run.js`) are Enrique's: do not touch them.
- Change `src/game/game.js` by editing the current file, never by pasting a listing.
- Commits end with `Co-Authored-By: Claude Opus 5.5 <noreply@anthropic.com>`.
- Invite code alphabet, exactly: `ABCDEFGHJKMNPQRSTUVWXYZ23456789` (31 characters), length 6.
- Link shape, exactly: `<origin>/?join=<CODE>`.
- Team names for player-made teams follow the admin's rule: `cleanTeamName` then `validTeamName(name, config)` (`shared/team-rules.js`), 2 to 40 characters.

## Review Focus

1. A code pasted with spaces or in lowercase (`k7qm2p `) is read as `K7QM2P`, both from `?join=` and by the server (Tasks 3, 4, 6).
2. A player already in a team who opens a link sees "already in" and stays in their team; the code is cleared (Task 6).
3. The `?join=` code survives Register, Log in and a reload, and leaves the address bar without dropping other parameters such as `?debug` (Task 6).
4. Leaving: the captain hands over to the earliest joined member; the last member of a player-made team deletes it; an admin team stays, and one without a captain stays without (Task 4).
5. Two players taking the last place at once, or joining a team the last member is leaving: one wins, the other gets `full` or 404 `team`, never a member in a deleted team (Task 4).

---

### Task 1: Team totals on the server

**Files:**
- Modify: `api/_lib/ranking.js` (`rankTeams`, `teamStanding`, `teamBoardRows`)
- Modify: `api/_lib/boards.js` (`teamRows`)
- Modify: `api/leaderboard.js`, `api/auth/[action].js` (`teamOf`), `api/team/[action].js` (`members`, `comms`), `api/admin/[resource].js` (`TEAM_ROWS`)
- Modify: `shared/config.js` (remove `teams.minFinishers` and its comment line)
- Test: `tests/api/ranking.test.js`, `tests/api/leaderboard.test.js`, `tests/api/auth.test.js`, `tests/api/teams.test.js`, `tests/api/admin.test.js`, `tests/shared/config.test.js`

**Interfaces:**
- Produces: `teamRows(db)` rows `{ id, name, nickname, icon, color, captainId, members, finishers, total }`; `total` is the sum of the visible members' best finished scores, 0 with none; `finishers` counts visible members with a best score.
- Produces: `rankTeams(rows)` (no second argument): rows with `total > 0` ranked by `total` desc, then `finishers` desc, then name and id (existing `byNameThenId`); ranks 1, 2, 3. Rows at 0 follow with `rank: null`, `members` desc, then name and id.
- Produces: `teamStanding(board, teamId)` returns `{ rank, total, members, finishers, behind }`; `behind` is `{ team: { id, name, nickname, icon, color }, points: above.total - own.total }` for rank 2 and below, else null.
- Produces: `teamBoardRows(board)` rows `{ id, rank, name, nickname, icon, color, members, finishers, total }`.
- Produces: `me`'s `team` and `/api/team/members`' standing carry `total` in place of `average`; no `finishersNeeded` anywhere. Admin team rows carry `total` in place of `average`.

- [ ] **Step 1: Rewrite the ranking tests**

In `tests/api/ranking.test.js`, replace the `rankTeams` and `teamStanding` cases with:
- `ranks teams with points by total, then scorers, then name`: rows A total 9000 finishers 2, B total 9000 finishers 3, C total 12000 finishers 1, D total 0 members 5, E total 0 members 2. Expect order C (rank 1), B (2), A (3), D (null), E (null).
- `a single member's dive ranks a team`: one row total 400 finishers 1 gets rank 1.
- `teamStanding gives the gap to the team above`: for B above, `behind` equals `{ team: { id, name, nickname, icon, color } of C, points: 3000 }`; for C `behind` null; for D `behind` null and `rank` null.

- [ ] **Step 2: Run them and see them fail**

Run: `pnpm test tests/api/ranking.test.js`
Expected: FAIL (old ranking needs 3 finishers and an average).

- [ ] **Step 3: Implement the new `rankTeams`, `teamStanding`, `teamBoardRows` and `teamRows(db)`**

`teamRows` drops the `$1` parameter and `thirdFinishAt`; `coalesce(sum(m.best), 0)::int as total`. Update the doc comments to match.

- [ ] **Step 4: Update the callers and their tests**

`api/leaderboard.js`, `teamOf`, `members`, `comms` call `rankTeams(await teamRows(db))`. `TEAM_ROWS` uses `coalesce(sum(b.best) filter (where not p.hidden), 0)::int as total`. Remove `teams.minFinishers` from config. In the API tests, change expectations from `average` and `finishersNeeded` to `total`, and add to `tests/api/leaderboard.test.js`: `a team with one finished member is ranked by its total` (one member, score 5000: rank 1, total 5000) and `a hidden member's score leaves the total`.

- [ ] **Step 5: Run the whole suite**

Run: `pnpm test`
Expected: every API and shared test passes. UI tests that read `average` or `finishersNeeded` may fail; list them in the report for Task 2, do not change UI files here.

- [ ] **Step 6: Commit**

```bash
git add api shared/config.js tests/api tests/shared
git commit -m "Rank teams by the sum of their members' best dives"
```

### Task 2: Team totals on the screens

**Files:**
- Modify: `src/ui/copy.js`, `src/game/bridge-state.js`, `src/game/comms.js`, `src/ui/bridge-console.js`, `src/ui/leaderboard-screen.js`, `src/ui/title-board.js`, `src/pages/team-page.js` (stat tiles and behind line only), `src/pages/admin-page.js` (Teams column only)
- Test: `tests/ui/copy.test.js`, `tests/game/bridge-state.test.js`, `tests/game/comms.test.js`, `tests/ui/bridge-console.test.js`, `tests/ui/leaderboard-screen.test.js`, `tests/ui/title-board.test.js`, `tests/pages/team-page.test.js`, `tests/pages/admin-page.test.js`, `tests/ui/how-to-play.test.js`

**Interfaces:**
- Consumes: Task 1's `team.total`, `team.rank` (null with no points), `team.behind` (`{ team, points }` or null).
- Produces: `bridgeState` detail `{ kind: 'ranked', total, gap, next }` and `{ kind: 'unranked' }` (no count). `comms` kind `'no-points'` with `{ team }` replaces `'needs'`.

Copy, exactly (replacing the lines named):
- `BRIDGE.ranked: (total, gap, next) => next ? \`TOTAL ${formatScore(total)} · ${formatScore(gap)} TO ${upper(next)}\` : \`TOTAL ${formatScore(total)} · TOP TEAM\``
- `BRIDGE.unranked: 'NO POINTS YET · DIVE TO SCORE'`
- `BRIDGE.comms.noPoints: (team) => \`${teamDisplayName(team)} has no points yet\`` (replaces `needs`)
- `teamRankLine`: ranked `"<name>, rank 4, total 25,600."`, behind part unchanged; unranked `"<name> has no points yet."`
- `shareDiveText`: an unranked team adds nothing (the team sentence only when `team.rank`).
- `LEADERBOARD_COPY.total: 'Total'` (replaces `average`); `LEADERBOARD_COPY.noPoints: 'no points yet'` (the cell for an unranked row, replaces `needsMore`); `teamsFootnote: () => "Sum of each member's best score."`
- `TITLE_BOARD_COPY.teamsNote: 'total of best scores'`; `noRankedTeams = 'No team has points yet.'` (a constant now).
- `TEAM_PAGE_COPY.total: 'Total'` (replaces `average`); `teamBehindLine` unranked: `'No points yet. Dive to put the team on the board.'`
- Admin Teams column heading `'Total'`.
- Remove `finishersWord` and `needsMore` once unused.

- [ ] **Step 1: Update the tests to the new copy and shapes**

Each listed test file: replace `average` and `finishersNeeded` fixtures with `total`; assert the exact strings above. Add `bridgeState gives unranked for a team with no points` and `comms says the team has no points yet`.

- [ ] **Step 2: Run them and see them fail**

Run: `pnpm test tests/ui tests/game tests/pages`
Expected: FAIL on the changed strings and shapes.

- [ ] **Step 3: Implement the copy and the screen changes**

The team page's three stat tiles become Rank, Total, Members (`members` with `ofTotal(maxTeamMembers)`). The leaderboard's team columns: Rank, Team, Finished, Total.

- [ ] **Step 4: Run the whole suite**

Run: `pnpm test`
Expected: all pass. `grep -rn "finishersNeeded\|minFinishers" src api shared tests` prints nothing.

- [ ] **Step 5: Commit**

```bash
git add src tests
git commit -m "Show team totals on the boards, the console and the team page"
```

### Task 3: Invite codes in the database

**Files:**
- Create: `db/migrations/006_team_invites.sql`, `shared/invite-code.js`, `tests/shared/invite-code.test.js`
- Modify: `tests/api/helpers/seed.js` (`seedTeam`), `api/admin/[resource].js` (teams POST and `TEAM_ROWS`; players PATCH), `api/auth/[action].js` (`teamOf`), `api/team/[action].js` (`members`)
- Test: `tests/api/migrate.test.js`, `tests/api/admin.test.js`, `tests/api/auth.test.js`, `tests/api/teams.test.js`

**Interfaces:**
- Produces in `shared/invite-code.js`:
  - `INVITE_ALPHABET = 'ABCDEFGHJKMNPQRSTUVWXYZ23456789'`, `INVITE_LENGTH = 6`
  - `newInviteCode(pick = cryptoPick): string` where `pick(n)` returns an integer in `[0, n)`; the default uses `crypto.getRandomValues`.
  - `normalizeInviteCode(text): string | null`: trims, uppercases, returns the code when it is 6 alphabet characters, else null.
  - `inviteLink(origin, code): string` gives `${origin}/?join=${code}` (no double slash when origin ends in `/`).
- Produces in the database: `teams.invite_code` (unique, not null), `teams.made_by_player` (boolean, default false), `players.team_joined_at` (timestamptz).
- Produces: `me`'s `team.inviteCode`, `/api/team/members`' `team.inviteCode`; admin team rows `inviteCode` and `madeByPlayer`.
- Produces: `seedTeam(db, { ..., madeByPlayer = false })` returns `inviteCode` too; `seedPlayer` with a `teamId` sets `team_joined_at = now()`.

Migration body (the one block the plan fixes, so every existing team gets its own random code):

```sql
alter table teams add column invite_code text, add column made_by_player boolean not null default false;
update teams t set invite_code = (
  select string_agg(substr('ABCDEFGHJKMNPQRSTUVWXYZ23456789', 1 + floor(random() * 31)::int, 1), '')
  from generate_series(1, 6) where t.id is not null
);
alter table teams alter column invite_code set not null, add constraint teams_invite_code_key unique (invite_code);
alter table players add column team_joined_at timestamptz;
update players set team_joined_at = created_at where team_id is not null;
```

- [ ] **Step 1: Write the code rule tests**

`tests/shared/invite-code.test.js`: `newInviteCode` with `pick = () => 0` is `'AAAAAA'`, with `pick = (n) => n - 1` is `'999999'`; 200 default codes all match `/^[ABCDEFGHJKMNPQRSTUVWXYZ2-9]{6}$/`; `normalizeInviteCode(' k7qm2p ')` is `'K7QM2P'`; `normalizeInviteCode('K7QM2O')` (an O) and `('K7QM2')` are null; `inviteLink('https://a.b', 'K7QM2P')` and `inviteLink('https://a.b/', 'K7QM2P')` are both `'https://a.b/?join=K7QM2P'`.

- [ ] **Step 2: Run and see them fail**

Run: `pnpm test tests/shared/invite-code.test.js`
Expected: FAIL, module missing.

- [ ] **Step 3: Implement `shared/invite-code.js` and the migration**

- [ ] **Step 4: Wire the codes in**

Admin teams POST inserts `newInviteCode()` and retries up to 5 times when the error's `constraint` is `teams_invite_code_key` (other unique errors keep their 409). Admin players PATCH sets `team_joined_at = now()` when `teamId` changes to a team. `teamOf` and `members` return `inviteCode`; `TEAM_ROWS` returns `invite_code as "inviteCode", made_by_player as "madeByPlayer"`. Update `seedTeam` and `seedPlayer`.

Tests to add: `tests/api/migrate.test.js` `006 gives every existing team a distinct code and marks it admin-made`; `tests/api/admin.test.js` `a team the admin creates gets an invite code`; `tests/api/auth.test.js` `me carries the team's invite code`.

- [ ] **Step 5: Migrate the local database and run everything**

Run: `pnpm db:migrate && pnpm test`
Expected: migration 006 applied once; all tests pass.

- [ ] **Step 6: Commit**

```bash
git add db shared api tests
git commit -m "Give every team an invite code"
```

### Task 4: Create, preview, join by code, leave

**Files:**
- Modify: `api/teams/[action].js` (add `create`, `invite`; `join` takes a code), `api/team/[action].js` (add `leave`), `src/net/api.js`
- Test: `tests/api/teams.test.js`, `tests/net/api.test.js`

**Interfaces:**
- Consumes: Task 3's `newInviteCode`, `normalizeInviteCode`, the new columns.
- Produces (server), every write in one transaction with the team row locked `for update`:
  - `POST /api/teams/create { name, icon, color }`: session, no team. 201 `{ team: { id, name, nickname, icon, color, inviteCode } }`, the creator its member and captain, `made_by_player = true`, `team_joined_at = now()`. 400 `in-team` | `name` | `icon` | `color`; 409 `name-taken` when the cleaned name's key equals any team's `name_key` or `nickname_key`.
  - `GET /api/teams/invite?code=X`: no session. 200 `{ team: { id, name, nickname, icon, color, members, full } }`; 404 `invite` for an invalid or unknown code.
  - `POST /api/teams/join { teamId }` or `{ code }`: as today, plus `team_joined_at = now()`; an invalid or unknown code is 404 `team`.
  - `POST /api/team/leave`: session and a team, else 400 `no-team`. 204. Clears the player's team; when they were captain, `captain_id` becomes the member with the earliest `team_joined_at` (ties to the lower id), or null with no member left; a player-made team left with no member is deleted.
- Produces (client `createApi`): `createTeam({ name, icon, color })`, `invite(code)`, `joinByCode(code)`, `leaveTeam()`.

- [ ] **Step 1: Write the API tests**

In `tests/api/teams.test.js`:
- `creates a team with its creator as captain` (201, `inviteCode` matches the alphabet, `me` shows the team, `captainId` is the creator).
- `refuses create in a team, a bad name, icon or colour, and a name or nickname already used` (400 `in-team`, `name`, `icon`, `color`; 409 `name-taken` against an admin team's nickname "Los Gauchos" typed as "los  gauchos").
- `previews a team from its code without a session` (200 with `members` and `full`; lowercase code with spaces works; unknown code 404 `invite`).
- `joins by code` (and 404 `team` for an unknown code, 400 `full` at the cap).
- `leaving hands the captaincy to the earliest joined member`.
- `the last member leaving deletes a player-made team and keeps an admin team`.
- `leaving a team without a captain names no captain`.
- `two players joining the last place: one joins, the other gets full` (two concurrent `join` calls, cap 1 place left).
- `a join racing the last leave of a player-made team ends with no member in a deleted team` (run leave and join concurrently; afterwards either the team exists with the joiner, or it is gone and the joiner has no team).

- [ ] **Step 2: Run and see them fail**

Run: `pnpm test tests/api/teams.test.js`
Expected: FAIL on the new actions (404 `action`).

- [ ] **Step 3: Implement the four actions and the client methods**

- [ ] **Step 4: Run everything**

Run: `pnpm test`
Expected: all pass.

- [ ] **Step 5: Commit**

```bash
git add api src/net tests
git commit -m "Let players create, join by code and leave teams"
```

### Task 5: Links from the page's address, team page and admin

**Files:**
- Modify: `shared/config.js` (remove `share`), `src/ui/title-screen.js` (Share), `src/game/game.js` (dive Share), `src/pages/team-page.js`, `src/pages/admin-page.js`, `src/ui/copy.js`
- Test: `tests/ui/title-screen.test.js`, `tests/pages/team-page.test.js`, `tests/pages/admin-page.test.js`, `tests/ui/copy.test.js`, `tests/shared/config.test.js`

**Interfaces:**
- Consumes: Task 3's `inviteLink`, `team.inviteCode`; Task 4's `api.leaveTeam()`.
- Produces: the title and the team page take an `origin` option (default `window.location.origin`) so tests pass `'https://test.example'`.

Copy, exactly:
- `inviteText = (team, link) => \`Join ${teamFullName(team)} in Deep Harvest: ${link}\`` (replaces `shareTeamText`)
- `TEAM_PAGE_COPY.invite: 'Copy invite link'`, `TEAM_PAGE_COPY.leave: 'Leave team'`, `TEAM_PAGE_COPY.leaveConfirm: 'Sure? Leave'`
- `ADMIN_COPY.inviteLink: 'Invite link'`, `ADMIN_COPY.playerMade: 'Player-made'`

- [ ] **Step 1: Write the tests**

- Title Share copies `'https://test.example'` (from the `origin` option).
- Team page: every member (not only the captain) sees Copy invite link, which copies `'Join Los Gauchos (DM Argentina) in Deep Harvest: https://test.example/?join=K7QM2P'`; Leave team needs a second click (`'Sure? Leave'`), calls `leaveTeam` once and then sends the page to `/`.
- Admin Teams tab shows each team's link (`<origin>/?join=<code>`) and the Player-made mark only on `madeByPlayer` rows.
- `config.share` no longer exists.

- [ ] **Step 2: Run and see them fail**

Run: `pnpm test tests/ui tests/pages tests/shared`

- [ ] **Step 3: Implement**

The dive's Share text in `game.js` uses `shareDiveText(..., window.location.origin)`. `grep -rn "share.url" src api shared` prints nothing afterwards.

- [ ] **Step 4: Run everything**

Run: `pnpm test`
Expected: all pass.

- [ ] **Step 5: Commit**

```bash
git add shared src tests
git commit -m "Build every link from the page's own address; invite and leave on the team page"
```

### Task 6: The invite card and Create a team in the game

**Files:**
- Create: `src/game/invite.js`, `src/ui/invite-card.js`, `src/ui/team-create.js`, `tests/game/invite.test.js`, `tests/ui/invite-card.test.js`, `tests/ui/team-create.test.js`
- Modify: `src/ui/team-picker.js` (a Create a team button), `src/game/game.js` (`openTitle`, `readyToDive`), `shared/config.js` (`net.storageKeys.invite: 'deep-harvest-invite'`), `src/ui/copy.js`, `src/styles.css`
- Test: `tests/ui/team-picker.test.js`

**Interfaces:**
- Consumes: Task 3's `normalizeInviteCode`; Task 4's `api.invite`, `api.joinByCode`, `api.createTeam`; `TEAM_ICON_IDS` (`shared/team-icons.js`), `config.teams.colors`, `teamTile` (`src/ui/team-icons.js`), `showAccountScreen`.
- Produces in `src/game/invite.js` (pure):
  - `takeJoinCode(search): { code: string | null, search: string }`: reads and normalizes `join`, returns the search string without it (other parameters kept, `''` when none remain).
  - `inviteState({ account, preview }): 'login' | 'join' | 'in-team' | 'full' | 'unknown'` where `preview` is the `invite` answer's team or null, and `account` is the game's `account` (`mode`, `me.team`). Order: unknown before full before login before in-team before join.
- Produces: `showInviteCard(root, { team, state, doc }) => Promise<'join' | 'login' | 'dismiss'>`; `showTeamCreate(root, { api, teams, doc }) => Promise<{ team } | null>`; the picker resolves `{ team }` after a create as after a join.

Flow in `game.js`: at boot, `takeJoinCode(location.search)`; a code goes to `sessionStorage` under `storageKeys.invite` and `history.replaceState` drops it from the address. Each `openTitle`, before the title shows, a stored code runs the invite once: `api.invite(code)`, then the card for its state. `login` opens the Account card and, after it, the state is worked out again. `join` calls `api.joinByCode` and refreshes the account. Any answer clears the stored code. The title shows after.

Copy, exactly:
- `INVITE_COPY = { title: (team) => \`Join ${teamDisplayName(team)}\`, invited: 'Your colleagues invited you to their team.', members: (n, max) => \`${n} of ${max} members\`, join: 'Join', notNow: 'Not now', logIn: 'Log in or register to join', alreadyIn: (team) => \`You're already in ${teamDisplayName(team)}. Leave it from the team page first.\`, full: 'That team is full. Pick another one.', unknown: 'That invite link does not work any more. Pick a team from the list.', ok: 'OK' }`
- `PICK_COPY.intro: 'Join a team from the list or create your own. You can leave your team at any time from the team page.'`, `PICK_COPY.create: 'Create a team'`, `PICK_COPY.empty: 'No teams yet. Create the first one.'`
- `CREATE_TEAM_COPY = { title: 'Create a team', name: 'Team name', nameHint: (min, max) => \`${min} to ${max} characters. You become its captain.\`, nameError: (min, max) => \`Use ${min} to ${max} characters.\`, nameTaken: 'Another team already has that name.', icon: 'Icon', color: 'Color', create: 'Create', back: 'Back', failed: 'That did not work. Try again in a moment.' }`

- [ ] **Step 1: Write the pure tests**

`tests/game/invite.test.js`: `takeJoinCode('?join=k7qm2p&debug')` gives `{ code: 'K7QM2P', search: '?debug' }`; `('?join=K7QM2P')` gives search `''`; `('?debug')` gives code null; `('?join=bad')` gives code null and drops `join`. `inviteState`: preview null is `unknown`; `full: true` is `full`; mode `out` is `login`; a team in `me` is `in-team`; else `join`.

- [ ] **Step 2: Run and see them fail**

Run: `pnpm test tests/game/invite.test.js`

- [ ] **Step 3: Implement `src/game/invite.js`**

- [ ] **Step 4: Write the card tests**

`tests/ui/invite-card.test.js`: each state shows its exact copy and buttons (`join`: Join and Not now; `login`: Log in or register to join and Not now; `in-team`, `full`, `unknown`: the line and OK, resolving `dismiss`); Escape resolves `dismiss`.
`tests/ui/team-create.test.js`: an icon and a colour start selected; a one-character name shows `nameError(2, 40)` and sends nothing; 409 `name-taken` shows `nameTaken`; success resolves `{ team }`.
`tests/ui/team-picker.test.js`: Create a team opens the create card and a created team resolves the picker with `{ team }`; the empty list shows `PICK_COPY.empty`.

- [ ] **Step 5: Implement the cards, the picker button, the styles and the `game.js` wiring**

The cards reuse the `card-backdrop` and `card` classes and the existing tile drawing.

- [ ] **Step 6: Run everything and check it in the browser**

Run: `pnpm test && pnpm build`
Expected: all pass, build green. Then on `pnpm dev:full` (port 3000, local database), with two test players: create a team as one, copy the link from the team page, open it in a fresh browser context, register the second player, Join; the address bar shows no `join` after load; leave as the captain and see the other member become captain. Screenshots of the invite card and the create card go in the report.

- [ ] **Step 7: Commit**

```bash
git add src shared tests
git commit -m "Invite card from ?join= links and Create a team in the picker"
```

### Task 7: System map, whole-branch review, Enrique's play

**Files:**
- Modify: `docs/system-map.md` (the four new actions, the invite path from link to team, totals in place of averages)

- [ ] **Step 1: Update the system map**

- [ ] **Step 2: Whole-branch review (opus) and its fix wave**

- [ ] **Step 3: Full suite and build**

Run: `pnpm test && pnpm build`
Expected: all pass.

- [ ] **Step 4: Commit**

```bash
git add docs/system-map.md
git commit -m "System map: player-made teams and invite links"
```

- [ ] **Step 5: Stop T1, Enrique plays it locally**

On `pnpm dev:full` at `http://localhost:3000`: create a team, copy the invite link, open it in a private window, register, join, leave (as captain and as the last member), and read the boards' totals. His changes become tasks 7b, 7c and so on before anything merges.

- [ ] **Step 6: Merge on his word only**

Merge `team-invites` into `plan-2`, then the normal deploy path (`pnpm sync:github`, `vercel deploy --prod --yes`), each step on his explicit go. Migration 006 runs in the production build: additive, no data removed.
