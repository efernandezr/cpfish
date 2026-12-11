# Player-made teams, invite links and team totals

Status: draft for Enrique's approval, 2026-12-11. Branch `team-invites` (from `plan-2` at 55ddd2a).
Tested locally before it merges into `plan-2` and `main`.

## Why

Today only the admin makes teams, a player picks one from a list once and stays in it, and the
team board ranks a team only after 3 members finished a dive, by their average. Enrique wants teams
to grow on their own: any player can start a team or join one, and every member can pull
colleagues in by sending a link. The admin keeps every power they have now.

## Goals

- Any logged-in player without a team can create a team and becomes its captain.
- Every member of a team can copy an invite link. Opening it leads to joining that team, through
  Log in or Register when needed.
- Every link the game makes is built from the address the page runs on, so the Vercel copy, the
  copy on Syngenta's internal network and a laptop each share their own address with no setup.
- A player can leave their team at any time.
- The team board ranks every team with points by the sum of its members' best dives.

## Non-goals

- Invite-only teams. The Pick your team list stays open: anyone can join any team with room.
  The link is a shortcut to a team, not a key. (Option 2, rejected 2026-12-11; switching to it
  later means hiding player-made rows from the list.)
- Per-person invites, expiry, or tracking who invited whom (option 3, rejected).
- Points that stay with the team where they were earned.
- Any change to the player board, scoring, the dive, or the admin's existing powers.

## Anti-goals (a failure even if it works)

- A link that sends a Syngenta colleague to the Vercel copy, or the reverse.
- An invitee who registers from a link and then has to find the team in the list by hand.
- Empty player-made teams piling up in the list.

## Approaches considered

1. Open list plus links (chosen by Enrique). Teams stay listed; each team has one short code; the
   link preselects the team. Smallest change; nobody waits for an invite.
2. Invite-only player teams. More control, but a player without a link is stuck.
3. One link per person with expiry and a record of who invited whom. More than an internal game
   needs.

## Decisions taken with Enrique (2026-12-11)

- Option 1, open list plus links.
- Links use the page's own address (`window.location.origin`). The title's Share and the dive's
  Share text follow the same rule; `config.share.url` goes away.
- Leaving a team is allowed at any time.
- Team score: the sum of each member's best dive (not of every dive). No minimum of finishers:
  a team with any points is ranked.

## Design

### Data (migration `006_team_invites.sql`, additive)

- `teams.invite_code text unique not null`: six characters from an alphabet without look-alikes
  (`ABCDEFGHJKMNPQRSTUVWXYZ23456789`, no 0, O, 1, I, L). Existing teams get a code in the
  migration.
- `teams.made_by_player boolean not null default false`: true for teams a player created.
- `players.team_joined_at timestamptz`: set on every join and on create; existing members get
  their `created_at`. Used to pick the next captain.

The production build runs migrations (`vercel-build`), so 006 applies at the deploy. It adds
columns only and deletes nothing.

### Rules (pure, unit tested)

- `shared/invite-code.js`: `newInviteCode(random)`, `validInviteCode(text)`, `inviteLink(origin,
  code)` giving `<origin>/?join=<code>`.
- Ranking (`api/_lib/ranking.js`): a team's `total` is the sum of its visible members' best
  finished scores (a dive left early counts, as it does today). Teams with a total above zero are
  ranked by total, then by more members with a score, then by name and id. Teams at zero follow
  without a rank, most members first, then by name. `finishersNeeded`, `average`,
  `thirdFinishAt` and `config.teams.minFinishers` go away. `teamStanding`'s `behind` becomes
  `{ team, points }` from totals, or null for rank 1 and for an unranked team.

### Server (functions in `api/`)

- `POST /api/teams/create { name, icon, color }`: needs a session and no team. Creates the team
  with `made_by_player = true`, a fresh code (retried on the rare clash), the creator as member
  and captain. 201 `{ team }`; 400 `in-team` | `name` | `icon` | `color`; 409 `name-taken`
  (checked against other teams' names and nicknames).
- `GET /api/teams/invite?code=K7QM2P`: no session needed. 200 `{ team: { id, name, nickname,
  icon, color, members, full } }`; 404 `invite` for an unknown code. Shows nothing about players.
- `POST /api/teams/join` takes `{ teamId }` (the list, as now) or `{ code }` (the link). Same
  checks: `in-team`, `full`, 404.
- `POST /api/team/leave`: any member. Clears their team. If they were captain, the member with the
  earliest `team_joined_at` becomes captain. If they were the last member of a player-made team,
  the team is deleted. Admin-made teams stay when empty. 204.
- `GET /api/team/members` and `me` gain the team's `inviteCode` for members.
- Leaderboard, title board, team page and comms answer `total` in place of `average`.

### Game (title flow)

- On load, a `?join=CODE` parameter is kept in `sessionStorage` and removed from the address bar,
  so a reload or Log in does not lose it and a shared screenshot does not show it.
- With a pending code, the title shows an invite card: the team's tile and name, "invited you to
  their team". Logged out: Log in or Register opens the Account card, then the card comes back
  with Join and Not now. Logged in without a team: Join and Not now. Already in a team: "You're
  already in <team>. Leave it from the team page first." Full or unknown code: one line, then the
  normal flow. The code is cleared once the card is answered.
- Pick your team gains "Create a team": a card with the name, the icon grid and the colours from
  `config.teams.colors`, with a random icon and colour preselected so a name and Create is enough.
  The intro line changes: players can leave at any time.

### Team page (`team.html`)

- "Copy invite link" for every member, copying "Join <team> in Deep Harvest: <link>". It replaces
  the current Share text there.
- "Leave team" for every member, with a second click to confirm, then back to the game.
- Stat tiles: Rank, Total, Members. The "needs N finishers" line goes; the behind line uses
  totals.

### Other screens touched

The leaderboard's team view, the title's docked board, the Bridge console (its `unranked` state
and comms line), How to play's "Bring your team" line, and the admin Teams tab (the invite link
per team and a "Player-made" mark; the admin keeps create, edit and delete as today).

### Copy

Every new line lives in `src/ui/copy.js`, English, no em or en dashes.

## Testing

- Unit tests for the code rules, the new ranking and the copy; API tests against the local
  database for create, invite preview, join by code, leave (captain handover, last member,
  admin team kept), and the boards' totals.
- Enrique plays the flow on the local full stack (`pnpm dev:full`, port 3000) with test
  accounts: create, copy a link, open it in a private window, register, join, leave.
- No Vercel preview deploy without asking: `vercel-build` runs the migrations against whatever
  database the Preview environment points to.
- `docs/system-map.md` updated in the same branch (new functions and the invite path).

## Calls made by Claude (for Enrique to check)

- Create is one card: name, icon and colour, the last two preselected at random.
- The invite card shows the team's name before Log in or Register (the preview needs no session).
- The `?join=` code leaves the address bar once read.
- Board ties: more members with a score, then name.
- Leaving never names a captain for a team that had none (an admin-made team without a captain
  stays without one); handover happens only when the captain leaves.
- No rate limit on the invite preview: the game has none today, a code only names a team, and the
  open list already shows every team, so guessing codes reveals nothing new.

## Left to the builder

File layout inside the existing modules, the card layouts within the current styles, test
fixtures, and the exact wording of copy lines (shown to Enrique in the pane before merging).
