# Thank-you board Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** A corkboard left of the start where signed-in players write and read anonymous thank-you notes, and admins remove or restore them.

**Architecture:** One table (`thank_notes`, migration 007) behind one function (`api/thanks.js`) and one admin resource (`thanks`). A pure rule decides when the Write pill shows; a scene module draws the board with a collider; a card module writes and reads; `game.js` wires them like the quiz balloons.

**Tech Stack:** Three.js, Vite, plain JavaScript ES modules, Vitest, serverless functions (`Request` in, `Response` out), Postgres.

**Spec:** `docs/specs/2026-12-14-thank-you-board-design.md` (approved 2026-12-14). Mockups: https://claude.ai/artifact/RJJ2siMohaJrCfNpKUoNjA

**Names differ from the spec on purpose:** `config.notes` and `src/game/notes.js` already belong to the crew radio's dive notes, so this feature is "thanks" everywhere: `config.thanks`, `config.thankBoard`, `shared/thanks-rules.js`, `api/thanks.js` (`/api/thanks`), the admin resource `thanks`. The table keeps the spec's name, `thank_notes`.

**Branch:** `thank-you-board`, cut from `plan-2` at a59c7e9. Merge into `plan-2` only on Enrique's word after Stop T1.

## Global Constraints

- No em dashes or en dashes anywhere (code, comments, copy, docs, commits).
- Every tunable number in `shared/config.js`; the API imports it.
- Rule modules in `src/game/` and `shared/` stay pure (no Three.js, no DOM) and unit tested; `src/scene/` modules only draw.
- Every player-facing string through `src/ui/copy.js` from `src/ui/lang/en.js`, `es.js`, `pt-BR.js`, added to all three at once; the admin page's strings go in `ADMIN_COPY` (English, as today).
- Notes: at most 200 characters counted in code points; at most 5 a player in any 24 hours; 50 a page; newest first; shown as "Anonymous"; never rendered as HTML.
- Board at about x -9, z 37, facing the start (x 0, z 42); `promptRadius` 6 measured on the floor plane (x and z only).
- Shell: prefix commands with `export PATH="$HOME/.nvm/versions/node/v22.23.1/bin:$PATH" &&`. The local Postgres runs on port 5434 (`pnpm db:up` if not).
- Commit messages end with `Co-Authored-By: Claude Opus 5.5 <noreply@anthropic.com>`.
- `docs/system-map.md` changes in the same commit as the block it describes.

## Review Focus

1. A note holding `<b>hi</b>` or `<script>` shows those characters as text in the card and the admin table. (Task 4 and Task 2 tests.)
2. A held or repeated Enter: the Enter that opens the card must not send or type into it, and closing the card must not reopen it until the sub leaves and comes back. (Task 3 rule test, Task 4 card test.)
3. Emoji and accented letters count as one character each, the same in the card's counter and on the server. (Task 1 rule test.)
4. A session that ends while the card is open: Send answers 401 and the card says so, keeping the text. (Task 4 test.)
5. A double click on Send makes one note: Send is disabled while sending. (Task 4 test.)

---

### Task 1: Notes on the server

**Files:**
- Create: `shared/thanks-rules.js`, `db/migrations/007_thank_notes.sql`, `api/thanks.js`
- Modify: `shared/config.js` (add `thanks`), `src/net/api.js`, `tests/api/helpers/db.js` (truncate list), `tests/api/migrate.test.js` (expected list), `docs/system-map.md` (Functions and Neon rows)
- Test: `tests/shared/thanks-rules.test.js`, `tests/api/thanks.test.js`, `tests/net/api.test.js`, `tests/shared/config.test.js`

**Interfaces:**
- Produces: `config.thanks = { maxChars: 200, perDay: 5, pageSize: 50 }`.
- Produces: `cleanThanks(text: string) -> string` (trim, every run of whitespace including line breaks becomes one space), `thanksLength(text: string) -> number` (code points of the cleaned text), `validThanks(text: string, maxChars: number) -> boolean` (cleaned length 1 to maxChars).
- Produces: `GET /api/thanks?before=<id>` 200 `{ notes: [{ id, body, createdAt }], total }`, 400 `{ error: 'before' }` when `before` is not a positive integer; `POST /api/thanks { body }` 201 `{ note: { id, body, createdAt } }`, 400 `text`, 429 `limit`. Both 401 `auth` without a session. Never cached.
- Produces in `src/net/api.js`: `thanks: (before = null) => call('GET', ...)`, `sendThanks: (body) => call('POST', '/api/thanks', { body })`.

- [x] **Step 1: Write the failing rule tests** in `tests/shared/thanks-rules.test.js`: `cleanThanks('  hi\n\nthere  ')` is `'hi there'`; `thanksLength('héllo 🌱')` is 7; `validThanks('', 200)` and `validThanks('   ', 200)` are false; `validThanks('a'.repeat(200), 200)` true, 201 false; `validThanks('🌱'.repeat(200), 200)` true.
- [x] **Step 2: Write the failing API tests** in `tests/api/thanks.test.js` (pattern of `tests/api/leaderboard.test.js`: `useTestDatabase('thanks')`, `seedPlayer`, `getAs`, `postJson`, `read`):
  - 401 `auth` for GET and POST without a cookie;
  - POST stores the cleaned body and returns 201 with `{ id, body, createdAt }`; GET returns it newest first, `total` 1, no player field anywhere in the answer, `cache` `no-store`;
  - 400 `text` for empty, whitespace only and 201 characters;
  - the sixth POST within 24 hours answers 429 `limit`; a note seeded 25 hours ago does not count; a removed note still counts;
  - removed notes (`removed_at` set) are left out of GET and of `total`;
  - 55 notes: the first page holds 50, `before=<id of the 50th>` returns the other 5; `before=abc` and `before=0` answer 400 `before`.
- [x] **Step 3: Run them and see them fail.** `pnpm vitest run tests/shared/thanks-rules.test.js tests/api/thanks.test.js` fails: modules not found.
- [x] **Step 4: Write `shared/thanks-rules.js`** with the three functions above (code points by `[...text].length`).
- [x] **Step 5: Write `db/migrations/007_thank_notes.sql`:**

```sql
-- Deep Harvest, the thank-you board (spec 2026-12-14): anonymous notes, removed by admins, never deleted.
create table thank_notes (
  id serial primary key,
  player_id uuid not null references players (id) on delete cascade,
  body text not null,
  created_at timestamptz not null default now(),
  removed_at timestamptz,
  removed_by uuid references players (id) on delete set null
);
create index thank_notes_shown on thank_notes (id desc) where removed_at is null;
create index thank_notes_player_day on thank_notes (player_id, created_at);
```

  Add `thank_notes` to the truncate in `tests/api/helpers/db.js` and `'007_thank_notes.sql'` to the expected list in `tests/api/migrate.test.js`.
- [x] **Step 6: Write `api/thanks.js`** with `GET` and `POST` through `handle`, `requirePlayer`, `json`, `readJson(request, config.server.maxBodyBytes)`. The limit and the insert are one statement, no lock (spec: about 5 is enough):

```sql
insert into thank_notes (player_id, body)
select $1, $2
where (select count(*) from thank_notes where player_id = $1 and created_at > now() - interval '24 hours') < $3
returning id, body, created_at as "createdAt"
```

  No row back means 429 `limit`. Add `config.thanks` and the two client calls; add a config test for the three numbers and an api test for the two calls' method and path.
- [x] **Step 7: Run the tests and see them pass.** `pnpm vitest run tests/shared/thanks-rules.test.js tests/api/thanks.test.js tests/api/migrate.test.js tests/net/api.test.js tests/shared/config.test.js`: PASS. Then `pnpm db:migrate` applies 007 to the local `cpfish` database.
- [x] **Step 8: System map and commit.** Functions row: `GET` and `POST /api/thanks` in one line; Neon row: `thank_notes`. Commit "Thanks: notes on the server (migration 007, /api/thanks)".

### Task 2: Admin Notes tab

**Files:**
- Modify: `api/admin/[resource].js` (resource `thanks`, header comment), `src/pages/admin-page.js` (TABS, RENDER, `thanksTab`), `src/ui/copy.js` (`ADMIN_COPY`), `src/pages/pages.css`, `docs/system-map.md` (Functions and Static files rows)
- Test: `tests/api/admin.test.js`, `tests/pages/admin-page.test.js`

**Interfaces:**
- Consumes: the `thank_notes` table (Task 1).
- Produces: `GET /api/admin/thanks` 200 `{ rows: [{ id, body, createdAt, removedAt, author: { name, team }, removedBy }] }` newest first, removed ones included (`team` the team's name or null, `removedBy` the admin's name or null); `PATCH /api/admin/thanks { id, removed }` 200 `{ row }`, 400 `removed` when not a boolean, 404 `note`. No POST or DELETE (405 `method`).

- [x] **Step 1: Write the failing API tests** in `tests/api/admin.test.js`: an admin lists two notes newest first with author name and team; PATCH `removed: true` sets `removedAt` and `removedBy` to the admin's name and the note leaves `GET /api/thanks`; PATCH `removed: false` restores it and clears both; `removed: 'yes'` 400 `removed`; an unknown id 404 `note`; a player gets 403 `role`; DELETE answers 405.
- [x] **Step 2: Write the failing page tests** in `tests/pages/admin-page.test.js`: the tab bar reads Teams, Players, Questions, Notes, Settings, Report; the Notes tab shows the title "Thank-you notes", the counts line "1 shown in the game · 1 removed", a row with Remove and a removed row struck through with "Removed by Ana Silva" and Restore; a body `<b>hi</b>` appears as text (no `b` element in the cell); clicking Remove calls `adminUpdate('thanks', { id, removed: true })` and redraws the row.
- [x] **Step 3: Run them and see them fail.** `pnpm vitest run tests/api/admin.test.js tests/pages/admin-page.test.js`: FAIL.
- [x] **Step 4: Add the `thanks` resource** to `RESOURCES` in `api/admin/[resource].js` with `GET` and `PATCH`.
- [x] **Step 5: Add the tab.** `TABS = ['teams', 'players', 'questions', 'thanks', 'settings', 'report']`; `thanksTab(split)` builds a `<table>` (Note, Written by, Sent, Action) with `textContent` only; strings in `ADMIN_COPY`: `tabs.thanks: 'Notes'`, `thanksTitle: 'Thank-you notes'`, `thanksNote: 'Notes appear in the game as soon as they are sent. Players see them as Anonymous; only admins see who wrote them.'`, `thanksCounts(shown, removed)`, `remove: 'Remove'`, `restore: 'Restore'`, `removedBy(name)`. Sent uses `shortDate`.
- [x] **Step 6: Run the tests and see them pass.** Same command: PASS.
- [x] **Step 7: System map and commit.** Commit "Thanks: the admin Notes tab".

### Task 3: The board in the tank and its prompt rule

**Files:**
- Create: `src/game/thank-board.js` (pure), `src/scene/thank-you-board.js`
- Modify: `shared/config.js` (add `thankBoard`), `src/scene/environment.js` (add the board, its collider and its keep-clear circle), `docs/system-map.md` (3D tank row)
- Test: `tests/game/thank-board.test.js`, `tests/scene/thank-you-board.test.js`, `tests/scene/colliders.test.js`, `tests/shared/config.test.js`

**Interfaces:**
- Produces: `config.thankBoard = { position: { x: -9, z: 37 }, faces: { x: 0, z: 42 }, promptRadius: 6, rearmFactor: 1.5, size: {...}, colors: {...} }` (size and colours the builder's, from look A on the canvas; slip colours from `docs/brand-palette.md` tints).
- Produces in `src/game/thank-board.js`: `boardYaw(position, faces) -> number` (radians, so the board's front, local +z, points at `faces`); `createBoardPrompt() -> { armed: true, showing: false }`; `stepBoardPrompt(state, subPosition, board) -> state` (floor distance from `board.position`; `showing` is `armed && d <= promptRadius`; after a disarm, `armed` returns only when `d > promptRadius * rearmFactor`); `disarmBoardPrompt(state) -> state` (`armed: false, showing: false`).
- Produces in `src/scene/thank-you-board.js`: `createThankYouBoard(cfg, word, { doc = document } = {}) -> { group, collider, relabel(word) }`; `collider` a `box` collider (`src/game/collision.js` shape) around posts and frame; `relabel` repaints the plank's canvas texture.

- [x] **Step 1: Write the failing rule tests** in `tests/game/thank-board.test.js`: `boardYaw({x:-9,z:37},{x:0,z:42})` turns local +z toward (0, 42) (check with `Math.sin`/`Math.cos` of the result against the unit vector); a sub at floor distance 5.9 shows, 6.1 does not; height does not matter (sub at y 30 directly above shows); after `disarmBoardPrompt` a sub at distance 3 does not show, at 8.9 still disarmed, at 9.1 armed again, then at 3 shows.
- [x] **Step 2: Write the failing scene and collider tests:** `createThankYouBoard` returns a group with meshes and a `box` collider centred within 0.5 of (-9, 37); `relabel('GRACIAS')` changes the texture's `version`. In `tests/scene/colliders.test.js`: the spawn stays outside every collider and the board's collider does not touch the Christmas grove spots or any piece; in `tests/shared/config.test.js`: the board is at least 9 from the spawn on the floor plane and its prompt circle (6) does not reach the spawn.
- [x] **Step 3: Run them and see them fail.** `pnpm vitest run tests/game/thank-board.test.js tests/scene/thank-you-board.test.js tests/scene/colliders.test.js tests/shared/config.test.js`: FAIL.
- [x] **Step 4: Write the rule module and the scene module.** Look A: two posts, a cork face in a wooden frame, 8 to 10 slips at small random angles, a plank with the word on a `THREE.CanvasTexture` (pattern of `src/scene/zone-sign.js`).
- [x] **Step 5: Place it in `src/scene/environment.js`:** add the group, push its collider into `colliders`, add `{ x: -9, z: 37, radius }` (the footprint's half-diagonal plus `config.sub` radius) to the `avoid` lists for kelp, rocks and the reef. `createEnvironment` returns the board handle as `thankBoard` so the game can relabel it.
- [x] **Step 6: Run the tests and see them pass.** Same command, then `pnpm test`: all green.
- [x] **Step 7: Look at it.** `pnpm dev`, the title in the pane: the board appears in the camera's loop; start a practice dive: the board stands front left, turned to the sub. Screenshot both.
- [x] **Step 8: System map and commit.** Commit "Thanks: the corkboard left of the start".

### Task 4: The Write pill and the card

**Files:**
- Create: `src/ui/thanks-prompt.js`, `src/ui/thanks-card.js`
- Modify: `src/ui/copy.js` (`THANKS_COPY`, `thanksCounter`, `thanksTotal`, `thanksLimit`, `thanksMeta`), `src/ui/lang/en.js`, `es.js`, `pt-BR.js`, `src/ui/lang/index.js` only if a relative-time formatter is missing, `src/styles.css`
- Test: `tests/ui/thanks-prompt.test.js`, `tests/ui/thanks-card.test.js`, `tests/ui/dictionaries.test.js`

**Interfaces:**
- Consumes: `cleanThanks`, `thanksLength`, `validThanks`, `config.thanks` (Task 1).
- Produces: `createThanksPrompt(root, { onWrite }) -> { show(), hide(), relabel(), visible() }`: a glass pill bottom center, `role="status"` text plus a real `<button>` Write with the Enter key cap; hidden by default.
- Produces: `showThanksCard(root, { load(before) -> Promise<{ status, body }>, send(body) -> Promise<{ status, body }>, now = () => Date.now() }, { doc = document } = {}) -> Promise<void>` resolving when Back to the dive or Escape closes it. `load` and `send` are `api.thanks` and `api.sendThanks`.
- Dictionary keys (English; Spanish and Portuguese written by the builder and listed in the commit message for Enrique's read): `thanks.prompt` "Leave a thank-you note?", `thanks.write` "Write", `thanks.board` "THANK YOU", `thanks.title` "Thank-you board", `thanks.label` "What are you thankful for this year?", `thanks.placeholder` "Thanks to...", `thanks.anonymous` "Your name is not shown.", `thanks.counter` "{count} / {max}", `thanks.send` "Send", `thanks.sending` "Sending...", `thanks.sent` "Sent. Thank you!", `thanks.listTitle` "From your colleagues", `thanks.total` plural "{count} note" / "{count} notes", `thanks.author` "Anonymous", `thanks.yours` "Your note", `thanks.more` "Show more", `thanks.empty` "No notes yet. Be the first.", `thanks.loadFailed` "The notes can't load right now.", `thanks.sendFailed` "Couldn't send. Check your connection and try again.", `thanks.limit` "You've sent {count} notes today. Come back tomorrow.", `thanks.session` "Your session ended. Log in again from the menu to send a note.", `thanks.back` "Back to the dive", `thanks.escHint` "Esc also goes back". The meta line is `{author} · {ago}`, `ago` from `Intl.RelativeTimeFormat` in the language in force.

- [x] **Step 1: Write the failing card tests** in `tests/ui/thanks-card.test.js` (jsdom, fake `load` and `send`):
  - it opens with the list from `load(null)`, newest first, each meta "Anonymous · 2 hours ago" with `now` fixed; the count reads "128 notes";
  - a body `<b>hi</b>` is text: no `b` element in the card;
  - Send is disabled for empty text and past 200 characters; the counter reads "3 / 200" for `'🌱ab'`;
  - Send calls `send` once with the typed text even on a double click; while waiting it reads "Sending..."; on 201 the box empties, "Sent. Thank you!" shows and the note sits first with "Your note";
  - 429 shows "You've sent 5 notes today. Come back tomorrow.", 401 the session line, a rejected promise or 5xx the send failure line; each keeps the typed text;
  - `load` failing shows "The notes can't load right now." while the box and Send still work; an empty list shows "No notes yet. Be the first.";
  - Show more calls `load(<last id>)` and appends; it is gone once a page returns fewer than 50;
  - Enter in the box sends; a `keydown` Enter with `repeat: true` right after opening does nothing; Escape and Back to the dive resolve the promise and remove the card;
  - the card has `role="dialog"`, a labelled text box and focus starts in the text box.
- [x] **Step 2: Write the failing pill tests** in `tests/ui/thanks-prompt.test.js`: hidden until `show()`; the button click calls `onWrite`; `relabel()` after a language change shows the Spanish words. In `tests/ui/dictionaries.test.js` nothing new to write: it already checks the three dictionaries share keys.
- [x] **Step 3: Run them and see them fail.** `pnpm vitest run tests/ui/thanks-card.test.js tests/ui/thanks-prompt.test.js tests/ui/dictionaries.test.js`: FAIL.
- [x] **Step 4: Write the copy, both modules and the styles.** The card reuses the Deep glass tokens (`.card`, `--glass-*`) and the compact rule under 880 px tall; the pill matches the canvas. Every note's text is set with `textContent`.
- [x] **Step 5: Run the tests and see them pass.** Same command, then `pnpm test`: all green.
- [x] **Step 6: Commit.** "Thanks: the Write pill and the card" (the commit body lists the Spanish and Portuguese strings for Enrique's read).

### Task 5: Wiring in the dive

**Files:**
- Modify: `src/game/game.js`, `docs/system-map.md` (Screens and Game state rows), `.claude/launch.json` only if a full-stack entry is needed for the check (keep it out of the commit)
- Test: `tests/game/thank-board.test.js` (no change expected), the full suite

**Interfaces:**
- Consumes: everything above. `withTankFrozen`, `input.onPress`, `applyFlow` and the per-frame block around `checkBalloons` in `src/game/game.js`; `account.mode`; the language change listener that already relabels the HUD.

- [x] **Step 1: Hold the prompt state.** `let boardPrompt = createBoardPrompt()`, reset in `reset()` and at dive start beside `startQuiz()`. Create the pill once with the HUD (`createThanksPrompt(uiRoot, { onWrite: openThanks })`).
- [x] **Step 2: Step it each frame** in the playing block next to `checkBalloons`: when `account.mode === 'in'`, `boardPrompt = stepBoardPrompt(boardPrompt, sub.position, config.thankBoard)`, then `show()` or `hide()` the pill from `boardPrompt.showing`; any other mode, or any flow but `playing`, hides it.
- [x] **Step 3: Open the card.** `openThanks()` returns at once unless the flow is `playing` and the pill shows; it sets `boardPrompt = disarmBoardPrompt(boardPrompt)`, hides the pill and runs `withTankFrozen(() => showThanksCard(uiRoot, { load: api.thanks, send: api.sendThanks }))`. `input.onPress('Enter', openThanks)` and `input.onPress('NumpadEnter', openThanks)`.
- [x] **Step 4: Relabel** the board's plank and the pill in the existing language change listener: `environment.thankBoard.relabel(THANKS_COPY.board)`, `thanksPrompt.relabel()`.
- [x] **Step 5: Run everything.** `pnpm test` and `pnpm build`: green.
- [x] **Step 6: Play it on the full stack** (`pnpm dev:full`, port 3000, a local test player with a team): the pill appears near the board and not at the start; Enter and a click open the card; write, send, see it first; the sixth note today shows the limit line; Escape returns to the dive and the pill stays hidden until the sub leaves and returns; the admin page's Notes tab removes and restores it; the title shows the board; switching to Español relabels the plank and the pill; console clean. Screenshot the pill, the card after a send and the admin tab.
- [x] **Step 7: System map and commit.** Commit "Thanks: the board in the dive".

### Task 6b: The wall (read all notes, Enrique at Stop T1)

Enrique's call at Stop T1 (2026-12-14, option A of three drawn in chat): a second button on the pill, Read all, opens every note full screen as paper slips over the frozen tank, with no names; X or Esc closes it.

**Files:**
- Create: `src/ui/thanks-wall.js`, `tests/ui/thanks-wall.test.js`
- Modify: `src/ui/thanks-prompt.js` (and `tests/ui/thanks-prompt.test.js`), `src/game/game.js`, `src/ui/copy.js`, `src/ui/lang/en.js`, `es.js`, `pt-BR.js`, `src/styles.css`, `docs/system-map.md` (Screens row)

**Interfaces:**
- Consumes: `api.thanks(before)` resolving `{ status, body: { notes: [{ id, body, createdAt }], total } }` (50 a page, newest first, `before` = id of the oldest note shown); `config.thanks.pageSize`; `config.thankBoard.colors.slips` (the board's six slip colours, numbers like `0xfff3b0`); `formatRelative(then, now)` through a copy helper; `boardPromptVisible`, `withTankFrozen`, `input.onPress`, `acceptsInput` in game.js as `openThanks` uses them.
- Produces: `createThanksPrompt(root, { onWrite, onRead })` (the pill gains a second button, label `THANKS_COPY.read`, key cap `R`); `showThanksWall(root, { load, now }, { doc }) -> Promise<void>` resolving when X or Escape closes it.

- [ ] **Step 1: Tests first.** `tests/ui/thanks-wall.test.js`: opens as `role="dialog"` with `aria-modal` and a labelled title, focus on the X; the first load is `load(null)`; each note is a slip whose body is set as text (a body of `<b>x</b>` shows the characters, no element); a slip shows the relative time and no author, no "Anonymous", no name field anywhere; the total line uses the count from the first successful page and stays empty while unknown; Show more appears only when the last page was full and calls `load(<oldest id>)`; a note id already shown is never added twice; an empty first page shows `THANKS_COPY.empty`; a failed load shows `loadFailed` (401 shows `session`); Escape and the X each resolve the promise and remove the layer; Escape stops there (no other keydown listener sees it). Each slip takes a colour from `config.thankBoard.colors.slips` by `id % length` and a small tilt from its id (same id, same tilt). `tests/ui/thanks-prompt.test.js`: two buttons, the second calls `onRead`, `relabel()` rewrites both labels.
- [ ] **Step 2: Copy.** New keys in all three dictionaries, matching each dictionary's existing word for "note": `thanks.read` (Read all / Leer todas / Ler todas), `thanks.wallTotal` plural (`{count} notes from your colleagues`, with one/other and the forms the existing `thanks.total` uses in es and pt-BR), `thanks.wallHint` (Esc closes / Esc para cerrar / Esc fecha), `thanks.close` (Close / Cerrar / Fechar, the X's accessible name). Expose them on `THANKS_COPY` and a `thanksWallTotal(count)` helper; a `thanksAgo(then, now)` helper for the slip's time.
- [ ] **Step 3: The wall.** `src/ui/thanks-wall.js`, a sibling of `thanks-card.js` (same `textContent` rule, same paging and dedupe logic). Layout: a full-screen layer over the frozen tank (the dim backdrop the cards use), the title `THANKS_COPY.title` and the total line top left, a round X top right, a scrolling grid of slips (CSS grid, `repeat(auto-fill, minmax(200px, 1fr))`, gap about 14px), each slip on its pastel colour with dark text, a small tilt between -2 and 2 degrees, the body then the time line, Show more centred under the grid, `wallHint` bottom right. No tilt or entry motion under `prefers-reduced-motion`. Under 880 px tall the header tightens as the card's compact rule does. Rubik as the rest of the Deep glass UI.
- [ ] **Step 4: Wiring.** In game.js: `openThanksWall()` gates on `boardPromptVisible(...)` like `openThanks`, hides the pill, blurs focus, and runs `withTankFrozen(() => showThanksWall(uiRoot, { load: api.thanks }))`. It does **not** disarm the prompt (ruling R6), so the pill comes back at once beside the board and the player can write after reading. `input.onPress('KeyR', ...)` opens it while `acceptsInput(flow)` and the pill shows, with `preventDefault()`. The language listener relabels the pill's second button.
- [ ] **Step 5: Verify and commit.** The two test files, then `pnpm test` and `pnpm build`; commit `Thanks: the wall, every note full screen (Read all, R)`.

### Task 6: Final review and Stop T1

- [x] **Step 1: Whole-branch review** (opus) of `plan-2..thank-you-board` against the spec and this plan's Review Focus; fix wave if needed, re-run `pnpm test` and `pnpm build`.
- [ ] **Step 2: Stop T1.** Enrique plays it on the full local stack (the look from the start and the title, writing, reading, the limit, removing and restoring). His changes become Tasks 6b, 6c, ... before anything merges.
- [ ] **Step 3: On his word,** merge into `plan-2`; deploy only on his go (`pnpm sync:github`, then `vercel deploy --prod --yes`); the build applies migration 007; the Syngenta copy must run `pnpm db:migrate` first. The deploy carries 512939f (placeholders) and 24554b4 (news removal) too.
