# Organizer playbook

One page for running Deep Harvest on the day: getting the report, hiding a
name, flagging a run that cannot be honest, and where the admin key lives.

## The report

Open `/admin.html` on the live link and log in with your admin account (the
owner email in `config.accounts.ownerEmails`, or one in `ADMIN_EMAILS`), then Report, Download CSV. From a terminal, with
the organizer key: `curl -H "Authorization: Bearer <ADMIN_KEY>" -o
deep-harvest-report.csv https://deep-harvest.vercel.app/api/report.csv`.
Columns, in order: name, email, team, hidden, runs, finished runs, flagged
runs, best score, videos watched (max 5), eggs found (max 2), rings passed
(max 30), chain rings, quiz right answers (max 40), time played (minutes).
Eggs, rings, chain rings and quiz right answers are the most of each in one
finished run (Plan 4b added the two ring columns, Plan 4d the quiz column; a
run from before them counts 0).

## Teams, players and news

All on `/admin.html`. Teams: Create team (functional name, nickname,
icon, color, captain email of a registered player, who moves in), Edit,
Set captain, Delete (only an empty team). Players: search, Edit (name,
email, team, role, Hidden from the boards). A lost password: open the
player, type a new password, Save, and tell them in Teams; their sessions
end. News: Publish, or Save as draft and switch it on later. Settings: the
open window (outside it only admins dive) and the team size cap.

## The quiz questions

On `/admin.html`, Questions: four sections, Balloon 1 to 4 with their
corners, each holding up to ten questions. Add question (the balloon, the
text of up to 160 characters, four answers of up to 60 each, the right one,
Published); Edit, Up and Down, Publish or Unpublish, Delete (its answer
events stay, so a dive still running keeps its right answers). Only
published questions reach the game; every
dive asks each balloon's questions in a fresh random order, and the game
never receives the right answers, the server checks each choice. The forty
sample questions (`db/seed/quiz-samples.json`) are for the local database
(`pnpm db:seed:quiz`); production is filled here, or with the same script
against the production URL once every answer is checked.

## An offensive name

Hide the player, not the score. On `/admin.html`, Players, the player,
Hidden from the boards, Save; or in the Neon console: SQL editor, project
`deep-harvest-db`:

```sql
update players set hidden = true where email = '<their email>';
```

A hidden player leaves both boards, loses their rank and counts for no
team. The report keeps them, with `hidden` set to `yes`.

## A gamed run (a score that cannot be honest)

Flag the run, not the player. Find it first:

```sql
select r.id, p.name, p.email, r.score, r.started_at, r.finished_at
from runs r join players p on p.id = r.player_id
where p.email = '<their email>' order by r.finished_at desc;
```

Then flag it:

```sql
update runs set status = 'flagged', flag_reason = 'organizer' where id = '<run id>';
```

The player's other runs keep ranking.

## What the server checks by itself

Every finish is checked against the ten reasons in
`api/_lib/flag-run.js`: not active, missing videos, too short, too many
eggs, too many rings (more than 30), too many chain rings (more than the
rings passed after the first), too many pest hits, too many pest touches,
too many right quiz answers (more than the server's own answer events for
the run, or more than 40), or a score that does not match its own
breakdown.

The caps those checks use stop growing after `server.maxRunSec` (30
minutes), so a run left open for longer cannot outscore an honest 30
minute dive.

## Where the key lives

Vercel project `deep-harvest`, Environment Variables, `ADMIN_KEY`
(Production); `.env.local` on the developer's machine for the local full stack.
Never in git. `ADMIN_EMAILS` (more admin accounts, comma separated) sits
next to it in Vercel (Production and Preview) and in `.env.local`. Never
in git. The owner email in `config.accounts.ownerEmails` is an admin on
every host (Vercel and Syngenta's own) with no setup: register it first
on each new database, since registration does not check who owns an email.
