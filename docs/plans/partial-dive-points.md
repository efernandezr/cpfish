# Partial dive points: plan for Enrique's approval

Status: approved by Enrique on 2026-12-11 with the five recommended options (D1 to D5) and
built on branch `claude/partial-points-986ce3`, except his `flagReason` rule (see "Built" at the
end). Not pushed, merged or deployed.

## L0 Outcome

A player who leaves a dive before finding all five pieces keeps the points they
earned. The dive is saved, ranks on the leaderboard by its score like any other
dive, and the player is told it was saved.

## L1 The blocks involved

| Block | Job today | What talks to it |
| --- | --- | --- |
| Game loop (`src/game/game.js`) | Runs the dive, the Pause card, the End card | Reporter |
| Run state (`src/game/run-state.js`) | Counts pieces, pests, eggs, rings, answers | Game loop |
| Reporter and queue (`src/net/reporter.js`, `queue.js`) | Sends events in order, keeps the unsent ones in localStorage, resends on the next load | API client |
| Run route (`POST /api/runs`) | Opens a run row, status `active` | Database |
| Events route (`POST /api/runs/:id/events`) | Pings, videos, answers, and the finish; the finish calls `flagReason` | Run checks, database |
| Run checks (`api/_lib/flag-run.js`, Enrique's `flagReason`) | Decides ranked or flagged | Limits, scoring |
| Limits (`api/_lib/limits.js`) | Minimum run time and the caps | Config |
| Scoring (`shared/scoring.js`, Enrique's `scoreRun`) | The score from the counts | Game, run checks |
| Boards (`api/_lib/boards.js`, `ranking.js`) | Best `finished` run per player, team averages | Leaderboard, team page, comms, report |

```
Pause card / tab close
      |
   Game loop --finish event--> Reporter --(queue in localStorage)--> Events route
                                                                        |
                                                              flagReason (checks)
                                                                        |
                                                     runs.status = finished | flagged
                                                                        |
                                                   Boards --> Leaderboard, team page, CSV
```

## What happens today when a player leaves

The server only learns a score from a **finish** event, and the game sends one
only after the fifth video (or again from a bonus dive). So every exit before
the fifth piece loses the score.

| Exit | Game today | Server today |
| --- | --- | --- |
| Escape, Pause, Resume | Nothing leaves | Run stays `active` |
| Pause, Restart | "Stop this dive?" warns "all points are lost"; `reset()` then a new run | Old run stays `active` forever, no score |
| Pause, Main menu | Same warning; `reset()`, back to the title | Same |
| Close or reload the tab | `pagehide` sends a finish only in a bonus dive | Same |
| Offline at start | Practice dive, no server run | Nothing to save (unchanged by this plan) |
| Offline mid-dive | Video events wait in the queue and go on the next load | Run stays `active` |
| Finish with fewer than 5 videos (only a crafted client can do this) | n/a | `flagReason` returns `missing-videos`: flagged, never ranked |

Two facts the plan leans on:

1. `scoreRun` already takes any video count from 0 to 5. The score of a partial
   dive needs no new formula.
2. The server already scores a finish from its **own** video and answer events,
   never from the game's counts, and the caps on pests grow with the run's
   time. A partial finish is checked by the same machinery.

## L2 What changes, block by block

### Game loop (client)

- New function `leaveDive()`: when the run is still open (not finished, not a
  practice dive) and the score is above 0, it sends a finish with the counts as
  they are. It reuses `sendFinish()`; the finish event keeps its contract (no
  new event type), so older servers and the Syngenta copy read it the same way.
- Called from: Pause, Restart; Pause, Main menu; `pagehide` (today only in a
  bonus dive, now in any open dive). The reporter writes the event to
  localStorage before it sends, and the request uses `keepalive`, so a closed
  tab's finish still goes out, or goes on the next load if the player was
  offline.
- The confirmation card changes its copy: "Stop this dive? Your 1,250 points
  are saved to the board." (the number from `scoreRun`). With 0 points it keeps
  a plain "Stop this dive?" without the loss warning.
- Feedback after leaving: the finish answer already becomes the title's "Your
  last dive reached the board: rank N" line (`lastDiveNotice`). Today that line
  is read only when the title opens, and the answer usually lands a moment
  later. The plan redraws the title notice when the answer arrives, and on
  Restart shows the same line as a HUD toast.

### Events route (server)

No contract change. A finish for an active run with fewer than five video
events goes through `flagReason` as today; it ranks once `flagReason` stops
refusing it. Nothing else in `finish()` changes: `finished_at` is the leave
time, and the bonus dive's second finish still applies only to a run that
already finished.

### Run checks (Enrique's `flagReason`)

Two rules change, both his to write:

- `missing-videos` goes. A finish no longer needs all five videos. (The score
  check already uses the server's own video count, so a client cannot claim a
  video it never reported.)
- `short-run` compares the run's time with the videos the run **watched**, not
  all five: a run with pieces 1 and 3 needs at least their two `durationSec`.

I prepare: `minRunSeconds(config, pieces)` in `api/_lib/limits.js` takes the
watched piece ids (all pieces when left out, so today's callers keep working),
plus the failing tests in `tests/api/flag-run.test.js` that describe the new
rules. He writes the body. Suggested signature stays the same:
`flagReason(run, videoEvents, submitted, config, answerEvents)`.

### Scoring (Enrique's `scoreRun`)

No change needed. I add one test that pins the partial case (2 videos, some
pests) so the behaviour is written down; he confirms or rewrites.

### Boards, team page, comms, CSV

A partial dive is stored as `status = 'finished'`, so every reader that counts
finished runs picks it up with no query change: the player board, the "N dives
finished" line, the team average and finisher count, the comms line ("Ana
finished a dive: 1,250"), the admin lists and the CSV. Whether a dive was
complete is derived from its video events (5 of 5), so there is no new column
and no migration. The CSV gains one column, "complete runs".

### Bonus dive

Unchanged. Keep diving is offered only on the End card, which only a complete
dive reaches. A bonus dive already saves on Main menu and on tab close.

### Data and migration

None in the recommended options. The Syngenta copy needs no database step. Old
runs left `active` before this ships stay unscored (they have no counts to
score).

## Decisions for Enrique

### D1. How a partial dive ranks against a full one

1. ➡️ Best score wins, whatever the pieces. One board, one rule. A partial dive
   loses 1,000 per missing video, so a full dive almost always ranks higher.
2. Complete dives first, then partial dives by score. Rewards finishing, but a
   strong partial dive sits under a weak complete one.
3. Only complete dives rank; partial scores appear on the player's own line.

If wrong: changing 1 into 2 later is one sort key in `rankPlayers` plus the
video count in `bestRows`; no data is lost either way.

### D2. Does the leaderboard mark a partial dive

1. ➡️ No mark on the public board; the CSV has "complete runs". The score
   already tells the story.
2. A small "3/5" next to a partial best score. Needs the video count in
   `bestRows` and the leaderboard screen and projector to draw it.

If wrong: option 2 can be added later without touching stored data.

### D3. Runs left with no exit at all (browser crash, phone kills the tab without `pagehide`)

1. ➡️ Checkpoint in the browser. The game keeps the open dive's run id and
   latest counts in localStorage and updates them on every scoring event. On
   the next load, a checkpoint whose finish never went out is sent as a finish.
   No server change. Lost only if the player never comes back on that browser.
2. Server expiry. An `active` run with no ping for N minutes is scored from the
   server's own events (videos and right answers only; pests, eggs and rings
   are never reported before the finish). Needs a sweep: a scheduled job on
   Vercel and a different one on Syngenta's servers, or a lazy settle inside
   the leaderboard read.
3. Never count them. Only Main menu, Restart and tab close save.

If wrong: a crashed dive is lost (3), or scored low (2), or arrives days later
(1). Under option 1 a late finish gets the time caps of `server.maxRunSec` (30
minutes), the same as any long dive.

### D4. Team board: does a partial dive make the player a "finisher"

1. ➡️ Yes, it counts like any finished dive. No query changes, and teams may be
   removed anyway.
2. Only complete dives count toward the 3 finishers and the average. Changes
   `teamRows`, the team list, the team page and the admin teams query.

If wrong: a team reaches its ranking threshold earlier than intended (1), or
partial points never help a team (2).

### D5. A dive left at 0 points

1. ➡️ Not sent. Opening a dive and leaving at once adds no 0-point row to the
   board or the team.
2. Sent and stored like any other. The player shows on the board at 0.

## Effort and risk

Effort: one medium task for the client and limits (about half a day with
tests), Enrique's two functions (about 15 lines in `flagReason`, none in
`scoreRun`), then one review and a check in the pane on port 3002.

Risks:

- **Real video lengths.** Once `durationSec` holds the real lengths (188, 130,
  119 s, ...), the per-watched-video `short-run` rule still asks a player to
  stay at least as long as the videos they watched. Same constraint as today,
  just per video. The 34 API fixtures that need rewriting for real lengths are
  touched by this plan too; doing both in one pass saves a second rewrite.
- **Team board shifts.** Under D4 option 1, partial dives raise team finisher
  counts on the day it ships.
- **Late finishes.** A finish sent on the next load (offline, or D3 option 1)
  sets `finished_at` to that day, which is the board's tie-break and the CSV's
  time played.
- **Cheating surface.** No wider than today: the finish already passes the
  caps, the answer check and the score check; only the five-video gate opens.

## Tests that prove it

- `tests/api/limits.test.js`: `minRunSeconds(config, [1, 3])` sums only those
  pieces; no ids sums all (old behaviour).
- `tests/api/flag-run.test.js` (Enrique's, prepared failing): a 2-video finish
  that passes the caps returns null; a 2-video finish shorter than those two
  videos returns `short-run`; a 0-video finish with pests within the caps
  returns null; the score check uses the server's 2 videos.
- `tests/api/events.test.js` against Postgres: a partial finish answers
  `finished` with a rank; the old `missing-videos` case becomes a ranked
  partial; a partial dive and a full dive by one player keep the best score;
  the CSV's "complete runs".
- `tests/shared/scoring.test.js`: the partial case pinned.
- `tests/game/` (pure): the leave rule (send when open, score above 0, not a
  practice dive, not already finished) and, under D3, the checkpoint read and
  write.
- `tests/ui/copy.test.js`: the new confirmation copy with the score.
- In the pane on port 3002: dive, find two pieces, Main menu, see the title
  notice and the board; dive again, close the tab, reopen, see the dive on the
  board.

## Order of work after approval

1. Limits signature and tests; the failing `flagReason` tests; hand both
   functions to Enrique.
2. Client: `leaveDive()`, the Pause paths, `pagehide`, the copy, the title and
   HUD notice; under D3 the checkpoint.
3. CSV column; system map line for the finish's new callers.
4. Full test run, the pane check on port 3002, commit on this branch. No push,
   merge or deploy without his word.

## Built (2026-12-11)

- `api/_lib/limits.js`: `minRunSeconds(config, pieceIds)`, the watched pieces only (all when left
  out).
- `src/game/run-state.js`: `savesOnLeave(run, score)` and `finishBreakdown(counts)`.
- `src/net/checkpoint.js`: one localStorage entry per run, refreshed on every score change and
  every `net.pingSec`; entries older than `net.checkpointStaleSec` (150 s) go out as finishes on
  load and on each heartbeat, never the run this tab plays.
- `src/game/game.js`: `leaveDive()` from Pause, Restart; Pause, Main menu; and `pagehide` for any
  open dive. The title shows the rank when the finish's answer arrives (`noticeReady` in
  `src/ui/title-screen.js`); after Restart the new dive's HUD shows it as a toast.
- `src/ui/copy.js`: `confirmStopCard({ score, saved })`: "Your N points are saved to the board.",
  the practice line, or "Nothing scored yet."
- CSV: "complete runs" after "finished runs" (`reportRows(db, pieceCount)`).
- `docs/system-map.md`: the Network and Functions rows.

Waiting on Enrique: `flagReason` in `api/_lib/flag-run.js` (the TODO marks the place). Until he
writes it, a partial finish is still flagged `missing-videos`, and 10 tests fail on purpose (7 in
`tests/api/flag-run.test.js`, 3 in `tests/api/events.test.js`). A trial rule (drop the
`missing-videos` line; pass the watched pieces to `minRunSeconds`) made all 49 of those tests pass
and was then removed again.

Checked on port 3002 with that trial rule in place for the check only: the confirmation card
reads "Nothing scored yet." at 0 points and a 0-point leave sent no finish; a checkpoint for a dead
dive with two videos went out on reload, ranked 3rd with 2,100, and the title showed "Your last
dive reached the board: rank 3, best score 2,100." Not checked in the pane: a leave with points from
the Pause card or a closed tab (driving the sub in a hidden pane moves it one frame per key press);
the unit tests and the review cover that path.

Review (one fresh reviewer, 2026-12-11), fixed: a checkpoint no longer holds counts already sent in
a finish (a bonus dive writes one again only when its counts move on); the title notice after a
bonus leave matches the finish by its counts, not only its run; a tab back from sleep or the
background refreshes its checkpoint at once (`visibilitychange`). Left as is: a dive that scored
while its server run is still starting (the first second or two) and whose tab closes then sends
nothing.
