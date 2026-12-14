# Thank-you board: design

Status: approved by Enrique, 2026-12-14. Mockups: the canvas
https://claude.ai/artifact/RJJ2siMohaJrCfNpKUoNjA (look A, the card, the admin
Notes tab).

## Intent

A place in the tank where anyone can read short, anonymous thank-you notes from
colleagues and, if they want, leave one. It suits the year-end review: the game
already shows what each team did; this lets people thank each other for it.

The feature must stay out of the way. Enrique dropped the gratitude bottles on
2026-12-13 because they added a gate, many objects and a screen of their own.
This feature adds to the player's path one place, one optional button and one
card, and nothing to learn: no new key, no step before a dive, no mention in How
to play or the first run.

## Goals

- A corkboard in the tank, seen by every player in the first second of every
  dive and in the title screen's slow camera loop.
- Near it, an optional button that opens one card to write a note and read
  everyone's notes.
- Notes appear for everyone as soon as they are sent, shown as Anonymous.
- Admins can remove a note from the admin page, and restore it.

## Non-goals

- No points, no rank, no run event: writing a note never changes a score.
- No reactions, replies, likes, editing or deleting by the writer.
- No profanity filter or approval queue: admins remove after the fact
  (Enrique's call, 2026-12-14).
- The slips on the board are decoration; they do not show real notes.
- Notes are not in the organizer report (CSV).

## Anti-goals (a failure even if it works)

- Any step a player must pass to dive, or a card that opens by itself.
- A writer's name visible to anyone but admins.
- A note's text rendered as HTML.

## Decisions (Enrique, 2026-12-14)

| Decision | Choice |
| --- | --- |
| Shape | A board in the tank plus a card (way 1); notes are read in the card, not on the board |
| Look | Look A, a corkboard on two posts with a "THANK YOU" plank and coloured paper slips |
| Place | Just left of the start, facing the sub: about x -9, z 37 (the start is x 0, z 42, facing -z) |
| Moderation | Notes publish at once; admins remove (and can restore) in the admin page |
| Anonymity | Players see "Anonymous"; admins see the writer's name and team |

## Approaches considered

1. Board plus card (chosen): the board marks the place, the card does the
   writing and reading. Text in a card is readable on every laptop and in all
   three languages.
2. Notes cycling on the board's face, the button only for writing: more magic,
   but text in the 3D tank is small on a laptop and it needs more scene work.
3. Reading and writing from the menu, no board: the cheapest, but Enrique wants
   the place in the tank.

Looks considered on the canvas: A corkboard (chosen; it matches the barn, the
field school's chalkboard and the wooden signs, and its warm colours stand out
against the water), B a glass panel (findable but it competes with the rings),
C a note line (more small parts).

## The player's path

1. A dive starts. The board stands front left, turned toward the sub.
2. When the sub comes within `promptRadius` (6) of the board while the dive is
   playing, a small glass pill appears bottom center: an icon, "Leave a
   thank-you note?" and an orange **Write** button with an Enter key cap. Leaving
   the radius hides it. It never appears on the title, in the first run, on a
   card or the End card.
3. Enter or a click on Write freezes the tank (the quiz card's
   `withTankFrozen`) and opens the card. Swimming past changes nothing.
4. The card (Deep glass, as on the canvas):
   - title "Thank-you board"; the label "What are you thankful for this
     year?"; a text box of three lines with the placeholder "Thanks to...";
   - under it "Your name is not shown." and a counter "92 / 200"; **Send**
     (disabled while the text is empty or over the limit);
   - a divider; "From your colleagues" and the count "128 notes";
   - the notes, newest first, each with its text and "Anonymous · 2 h ago"
     (relative time in the player's language, `Intl.RelativeTimeFormat`); the
     list scrolls; "Show more" at its end loads older notes;
   - **Back to the dive**, and Escape, close the card and resume the tank.
5. Send: the button reads "Sending..."; on success the text box empties, the
   note appears at the top of the list marked "Your note" (only in this open
   card) and the line "Sent. Thank you!" shows under the box. The card stays
   open for reading.
6. Failures keep the typed text: the server out of reach ("Couldn't send. Check
   your connection and try again."), the daily limit ("You've sent 5 notes
   today. Come back tomorrow."), the list failing to load ("The notes can't
   load right now."), no session ("Log in to leave a note.", the list still
   hidden since reading needs a session too). No notes yet: "No notes yet. Be
   the first."

The board and the prompt work the same in a bonus dive. The Christmas season
does not change the board.

## The board (3D tank)

- A scene module, `src/scene/thank-you-board.js`, draws it from primitives
  (posts, a frame, a cork face, 8 to 10 coloured slips, a plank with the word),
  as the field school and the lighthouse are drawn. The plank's word is painted
  into a canvas texture from `copy.js` and repainted when the language changes
  (the relabel hook the title uses).
- Its numbers live in `config.thankBoard`: position, facing (toward the start),
  size, colours, `promptRadius` (6), the slip colours from the palette.
- A collider in `src/game/collision.js`, as the barn and the rocks have, and the
  spot added to the scatter's keep-clear list so no rock or kelp grows through
  it. The collider tests stay green.
- It sits inside the title camera's 14-unit loop (about 10.3 from the start),
  off the sub's straight path north (x 0), about 7.6 from the nearest Christmas
  tree, and below the rings (6 to 14 high).

## Data and server

- Migration `007_thank_notes.sql` (additive): `thank_notes` with `id`,
  `player_id` (the writer), `body`, `created_at`, `removed_at` (null while
  shown), `removed_by` (the admin). An index for the newest-first list and one
  for a player's notes of the last day.
- One function, `api/notes.js` (in the place `api/news.js` held), session
  required for both:
  - `GET /api/notes?before=<id>` returns `{ notes: [{ id, body, createdAt }],
    total }`: the newest `pageSize` (50) shown notes, older than `before` when
    given; `total` counts all shown notes. Never the writer.
  - `POST /api/notes { body }` returns 201 `{ note }`; 400 `text` when the body
    is empty after trimming or longer than `maxChars` (200, counted in code
    points); 429 `limit` past `perDay` (5) notes in the last 24 hours.
- The text rule lives in one pure module shared by the card and the server
  (`shared/thank-notes.js`): trim, turn line breaks into spaces, collapse runs of
  spaces, count code points.
- Admin: a `notes` resource in `api/admin/[resource].js`: `GET` lists every note
  newest first with the writer's name and team, removed ones included; `PATCH {
  id, removed }` removes (sets `removed_at`, `removed_by`) or restores. No hard
  delete.
- Numbers in `config.notes`: `maxChars` 200, `perDay` 5, `pageSize` 50.
- Every answer is JSON and never cached, as the other functions.

## Admin page

A **Notes** tab between Questions and Settings, flat like the other admin
panels: the title "Thank-you notes", the line "Notes appear in the game as soon
as they are sent. Players see them as Anonymous; only admins see who wrote
them.", the counts shown and removed, and a table: Note, Written by (name and
team), Sent, and **Remove** or, for a removed note, the text struck through with
"Removed by [admin]" and **Restore**.

## Copy

Every string goes through `src/ui/copy.js` into `en.js`, `es.js` and `pt-BR.js`
at once. The English is in "The player's path" and "Admin page" above. The
Spanish and Portuguese are written by the builder and marked for Enrique's read
and a native reader, as the onboarding's were. Notes themselves are shown as
written, in whatever language the writer used.

## Tests

- Pure rules: the text rule (`shared/thank-notes.js`), the prompt's in-range
  rule and the card's states (`src/game/`), unit tested.
- API against the local Postgres: list, paging, total, removed notes hidden,
  send, the length and daily limits, session required, the admin list, remove
  and restore, admin only.
- UI: the card's states (empty, loading, list, sending, sent, each failure),
  Escape, the text rendered as text never HTML; the admin tab.
- The collider tests with the board in place.

## Release notes

- The Vercel build applies migration 007. The Syngenta copy must run
  `pnpm db:migrate` before serving this code.
- `docs/system-map.md` gains the board (3D tank), the card (Screens), the
  `thank_notes` table and the functions in the same commit.

## Calls made after the builder check (Claude, 2026-12-14, for Enrique to check)

- **Who sees the pill.** Only a player with a session (account mode `in`). An
  offline practice dive shows the board but no pill, so the card never has to
  ask anyone to log in. Reading and writing both need the session, which keeps
  the notes behind the work-email sign-in.
- **When the pill shows.** Only while the flow is `playing` (the bonus dive is
  `playing` too) and no card, video or quiz is open. Pause, the intro, the End
  card and the title never show it.
- **Keys.** Enter opens the card only while the pill shows. In the text box
  Enter sends (a note is one paragraph; Shift+Enter does nothing extra) and
  Escape closes the card. Keys typed in the box never reach the sub: the tank is
  frozen and the dive's key handling ignores events from text fields. Closing
  the card does not reopen it: the pill arms again only after the sub leaves the
  radius and comes back, as the balloons do (`rearmFactor`).
- **Daily limit.** About 5 is enough: the count and the insert run in one
  statement, with no lock. Two sends in the same instant could make a sixth;
  that is acceptable.
- **Hidden players.** Their notes show: notes are anonymous, and an admin can
  remove a single note.
- **Ids and paging.** `thank_notes.id` is a serial, as `news` was, so
  `before=<id>` orders the list. `total` counts the shown notes when the list
  loads; a note removed while a card is open stays in that card until it is
  opened again.
- **List failure.** If the list fails to load, writing and Send still work.
- **Clearance.** The keep-clear circle is the board's footprint plus the sub's
  radius. The start faces -z, so -x is the screen's left, which matches the
  canvas.
- **Small screens.** The card uses the compact layout the onboarding cards use
  under 880 px tall. Phones are out of scope, as for the rest of the game.

## Left to the builder

The board's exact proportions and slip layout within the look on the canvas;
the prompt's icon; the Spanish and Portuguese wording; the order of the indexes;
how "Show more" sits at the list's end.

## Stop

After the build: Enrique tries the board on the full local stack (the look from
the start and from the title, writing, reading, the limit, removing and
restoring in the admin page), before the merge and any deploy.
