# Deep Harvest: an easier start for players who are not gamers

Status: approved 2026-12-13. Enrique picked Alternative B, the guided first run ("B, guided first
run"), with English, Spanish and Portuguese (Brazil); the logo and images stay the same. Based on
`plan-2` at 6359a18. Mockups: `docs/specs/2026-12-13-onboarding-ux-mockups.html`. The decisions
table below overrides the body where they differ.


## Decisions taken for the build

Enrique chose B and named the three languages. The open questions of section 7 he did not answer;
the build takes the calls made there, recorded as rulings he can reverse at the stop.

| # | Question | Taken for the build | Kind |
| --- | --- | --- | --- |
| 0 | Which alternative | B, the guided first run, with the fixes of 2.3 inside it. A and C are not built | Enrique, 2026-12-13 |
| 0b | Languages | English, Spanish, Portuguese (Brazil). Logo and images unchanged | Enrique, 2026-12-13 |
| 1 | Email and password before playing | Kept as today | Ruling O1 |
| 2 | Team before the first dive | Required, as today | Ruling O2 |
| 3 | Intro video | Plays on every dive from the title, as today | Ruling O3 |
| 4 | How to play | Part of the first dive only; from the menu after that | Ruling O4 |
| 5 | Where the language lives | In the browser only; no migration | Ruling O5 |
| 6 | An invitee after the account | Straight to How it works and the first dive | Ruling O6 |
| 7 | Drop-off numbers | Not needed for B; not pulled | Ruling O7 |
| 8 | Quiz, news, videos | Stay English, with one line saying so in Spanish and Portuguese | Ruling O8 |
| 9 | Now or next edition | Built for the running event | Ruling O9 |
| 10 | Who writes Spanish and Portuguese | Claude drafts both. Enrique reads the Spanish. A native reader for the Portuguese is raised again before any deploy | Ruling O10, open part Enrique's |
| 11 | Server | No migration, no new function file; 10 function files stay 10 | Ruling O11 |

## Why

Most players are office colleagues who open the game once, from a link, on a work laptop. Today a
new player passes five screens, makes five clicks, fills three fields and picks a team before the
sub moves. Every screen is in English. Enrique asked for a simple first-run onboarding (name,
team, rules and goals, then start), with the language choice inside it, and a straight path to
the menu for players who did it before.

## Goals

- A new player reaches the first dive with fewer decisions and no dead end.
- The language (English, Spanish, Portuguese of Brazil) is chosen inside the start path and kept
  for the next visit.
- A returning player goes straight to the menu, and from the menu straight into a dive.
- Nothing is added to the path that the player does not need to play.

## Non-goals

- Changing the dive, the scoring, the boards or the team rules.
- Translating images. The logo and the art stay the same in every language.
- Other languages than the three.
- Verifying email addresses, single sign-on, or email of any kind.

## The blocks this touches (L1)

```
 Browser                                              Server
+-----------------------------------------------+   +--------------------------------+
| Loading screen  (static, 5 s minimum)         |   | Auth function                  |
|        |                                      |   |  register, login, logout, me   |
|        v                                      |   | Teams function                 |
| Game flow (src/game/game.js)                  |<->|  list, create, invite, join    |
|  decides which screen comes next              |   | Runs function                  |
|        |                                      |   |  start a run (needs a team)    |
|        v                                      |   +--------------------------------+
| Screens: Invite card, Title, Account card,    |                  |
|  Pick a team, Create a team, How to play,     |                  v
|  Intro video                                  |           +------------+
|        ^                                      |           | Postgres   |
| Copy block (src/ui/copy.js), English only     |           | players,   |
| Browser storage: last `me`, sound, invite     |           | teams, runs|
+-----------------------------------------------+           +------------+
```

Contracts that matter here:

- Game flow to Auth function: `register` takes `{ email, password, name }` and answers the
  player with a session cookie. The display name is asked once, at registration, and no player
  screen changes it later. `me` answers who is logged in, the team, the settings and the quiz.
- Game flow to Runs function: a run starts only for a logged-in player who has a team
  (`api/runs/index.js:20` answers `no-team` otherwise).
- Screens to Copy block: every string comes from `src/ui/copy.js`.

## 1. Today's path, step by step

Counts are from the end of the loading screen to the first moment the sub moves. "Clicks" are
the fewest possible. "New words" are terms a non-gamer has to decode.

### 1.1 A brand-new player from a plain link

| # | Screen | What the player must do | Proof in code |
| --- | --- | --- | --- |
| 0 | Loading screen | Wait at least 5 s | `shared/config.js:34` (`minSec: 5`), `src/ui/loading-screen.js` |
| 1 | Title | Find START DIVE among four menu items, the Bridge console (NO CAPTAIN, GUEST DIVER, Log in, Register), the docked leaderboard, the News tab and the sound pill with its tag. Click START DIVE | `src/ui/title-screen.js`, `src/game/game.js:640` (`openTitle`), `src/ui/copy.js:435` (`BRIDGE`) |
| 2 | Account card, "Who is diving?" | The card opens on the Log in tab. Click the Register tab. Fill work email, password (8 to 72 characters), display name. Click Continue | `src/game/game.js:567` passes no tab, `src/ui/account-screen.js:16` (`tab = 'login'`), `api/auth/[action].js:46` (`register`) |
| 3 | Pick your team | Read a list with the columns Team, Members and Finished. Click Join on one row, or Create a team (a second card with a name, 20 icons and 8 colours) | `src/game/game.js:572`, `src/ui/team-picker.js`, `src/ui/team-create.js` |
| 4 | How to play | Read three cards (mission, six key rows, how you win). Click Dive in | `src/game/game.js:688`, `src/ui/how-to-play.js` |
| 5 | Intro video | Watch 10.4 s, or click Skip intro | `src/game/game.js:692` (`introThenRun`), `src/ui/intro-video.js` |
| 6 | The dive | Play | |

Totals: 5 screens, 5 clicks (START DIVE, Register tab, Continue, Join, Dive in), 3 fields. With a
new team: 6 clicks and 4 fields. Waiting: 5 s of loading plus up to 10 s of intro.

New words on the way (about 20): START DIVE, BRIDGE, NO CAPTAIN, GUEST DIVER, "take command",
Log in against Register, Work email, Display name, "the boards", Pick your team, nickname,
Members "3 of 20", Finished, captain, mission, puzzle pieces, Rings, Bugs, Challenges, "Steer the
sub", "Rise and dive", Skip intro.

Where a non-gamer is likely to stall or quit:

1. Title: two ways in. The orange START DIVE and the console's Log in and Register both look
   like the first step. The console speaks in role-play ("Log in to take command. Guest dives
   don't count."), which hints at a guest dive that does not exist: START DIVE always asks for
   an account (`readyToDive`, `src/game/game.js:565`). Six things compete for the eye.
2. Account card on the wrong tab. A new player types an email and a password into Log in and
   reads "That email and password do not match." (`src/ui/copy.js:363`, after a 500 ms delay,
   `api/auth/[action].js:74`). Nothing says "new here? register". The Register tab is a small
   tab above the form. This is the most likely place for a first-time player to give up.
3. A password for a game. The card asks for a work email and then a password on an outside
   address (`deep-harvest.vercel.app`). Security training tells colleagues not to do exactly
   that. The hint "Pick a password you use nowhere else" is honest and adds worry. A forgotten
   password has no reset, only "Email the organizer".
4. "Display name". The label does not say what it is for until the small hint under it.
5. Pick your team. A forced choice with nothing to decide it. The list is alphabetical, shows
   "Finished" and "No nickname yet", and has no "I do not know" way out. Back returns to the
   title with an account and no team, and START DIVE brings the same list again.
6. How to play shows a lot at once, in English, and it shows on every Start, also for players
   who have seen it (`src/game/game.js:688` always uses the first-dive state).
7. The whole path is English. The quiz, the crew radio and How to play carry points.

### 1.2 A brand-new player from a team invite link (`?join=CODE`)

| # | Screen | What the player must do | Proof in code |
| --- | --- | --- | --- |
| 0 | Loading screen | Wait at least 5 s | as above |
| 1 | Invite card, "Join Reef Raiders" | Click "Log in or register to join" | `src/game/game.js:192` keeps the code, `:643` runs the card before the title, `src/ui/invite-card.js` |
| 2 | Account card | Opens on Log in again. Click Register, fill 3 fields, click Continue | `src/game/game.js:601` passes no tab |
| 3 | Invite card, a second time | Now it offers Join. Click Join | `src/game/game.js:600` to `:603` loops back to the card |
| 4 | Title | Click START DIVE | `src/game/game.js:651` |
| 5 | How to play | Click Dive in | `:688` |
| 6 | Intro video | Watch or skip | `:692` |

Totals: 6 screens, 6 clicks, 3 fields. The invite link is the warmest entry there is (a
colleague asked), and it is one screen longer than the plain link. Stall points: the wrong tab
again (step 2), the same invite card twice (step 3), and landing on a menu after joining instead
of in the game (step 4).

### 1.3 A returning player

The session cookie lasts 90 days (`shared/config.js:1060`).

| # | Screen | What the player must do | Proof in code |
| --- | --- | --- | --- |
| 0 | Loading screen | Wait at least 5 s | |
| 1 | Title | The console shows the captain card and the team. Click START DIVE | `src/game/bridge-state.js`, `src/game/game.js:681` |
| 2 | How to play | Shown again. Click Dive in | `:688` |
| 3 | Intro video | Shown again (Enrique's call of 2026-10-05). Watch or skip | `:692` |

Totals: 3 screens, 2 clicks (3 with Skip), 0 fields. On another browser or after 90 days: plus
the Account card (2 fields, 1 click). A returning player never has to pick a team again.

### 1.4 What today's path already does well

- The title opens at once from the cached account and never waits for the server.
- The email field fixes `@syngenta.com`, so only the first part is typed.
- Create a team picks an icon and a colour at random, so a name is enough.
- Every refusal from the server is a code the screen turns into a sentence, so every sentence
  can be translated.

## 2. What all three alternatives share

### 2.1 The Language block

The mechanism of `docs/specs/2026-12-11-multilingual-design.md` (branch
`worktree-agent-a290fd3aeb9b207f3`) is reused as written, cut down to three languages:

- Dictionaries `en`, `es`, `pt-BR` behind today's `src/ui/copy.js`. Its 110 exports keep their
  names, so no screen changes its imports. English is the fallback for a missing line.
- The language is decided once per page load by a pure rule: `?lang=` in the address, then the
  browser's stored choice, then the first browser language that maps to one of the three
  (`es-MX` to `es`, `pt-PT` to `pt-BR`), then English.
- A few inline lines in `index.html` run the same rule before the bundle, set `<html lang>` and
  the loading screen's one word.
- A change of language reloads the page, because copy values are read when modules load and the
  3D textures are drawn at boot. The reload skips the 5 s minimum of the loading screen (a flag
  in `sessionStorage`), so a change costs about a second.
- The picker shows the language's own name (English, Español, Português), never a flag.
- No picker during a dive.

With three Latin-script languages the heavy risks of that spec fall away: no Chinese font, no
line-breaking work, no AZERTY key labels, no access-from-China check. What stays: Spanish and
Portuguese run 20 to 25 percent longer than English, the tight spots are the title's menu bar,
the Bridge console, the HUD hint and the crew radio, and a native reader checks each language.

Effort, shared by all three alternatives: M for the Language block and the English dictionary
(phase 1 of that spec), M for Spanish, Portuguese and the layout pass (phase 2). New strings of
the chosen alternative are written into the dictionaries from the start.

What stays English in every alternative, with one honest line where it shows: the quiz
questions, the news, the videos, the logo's tagline, team and brand names. (Call made, question
8.)

### 2.2 Images

The logo, the banners and the How to play art are used as they are. New screens use no new
picture with words in it. Step titles and labels are HTML text, so they follow the dictionary.

### 2.3 Fixes that belong to every alternative

These remove stalls found in section 1 and cost little. Alternative A is made of them;
B and C contain them.

- The Account card opens on Register for a browser that has never held a player, and on Log in
  for one that has.
- A taken email on Register moves the player to Log in with the email kept.
- An invite joins the team right after the account is made. The second invite card is gone.
- How to play is part of the first dive only. From the second dive on, START DIVE goes to the
  intro and the dive. How to play stays in the menu.
- Plain labels: "Your name" with "This is how the scoreboard shows you", "Create my player"
  on the button.

## 3. Alternative A: straighten the path (light)

Keep every screen. Fix the wrong turns, add the language pill, cut the repeats.

### 3.1 Flow

New player, plain link:

| # | Screen | Action |
| --- | --- | --- |
| 0 | Loading | wait |
| 1 | Title, guest state: one orange START DIVE, the console reduced to one line and one link | click START DIVE |
| 2 | Account card, opens on Register | 3 fields, click Create my player |
| 3 | Pick your team, with a helper line and the fullest teams first | click Join |
| 4 | How to play | click Dive in |
| 5 | Intro | watch or skip |

5 screens, 4 clicks, 3 fields.

New player, invite link: Invite card (click "Join Reef Raiders"), Account card on Register
(3 fields, click), joined at once, How to play (click), intro. 4 screens, 3 clicks, 3 fields.

Returning player: Title (click START DIVE), intro. 2 screens, 1 click.

### 3.2 Changed screens

Title, guest state:

```
+--------------------------------------------------------------------------------+
| [DEEP HARVEST logo]                              [English v]  [Song ||| M]     |
|                                                                                |
|                                                                                |
|                          (live tank)                     +------------------+  |
|                                                          | TOP TEAMS        |  |
|  New here? START DIVE sets you up in a minute.           | 1 Basel Gang     |  |
|  Played before? Log in                                   | 2 Reef Raiders   |  |
| +------------------+-------------+-------------+-------+ | ...              |  |
| | > START DIVE     | How to play | Leaderboard | Share | +------------------+  |
| +------------------+-------------+-------------+-------+                       |
|  syngenta   GDM                                                                |
+--------------------------------------------------------------------------------+
```

Account card, opened on Register for a new browser:

```
+----------------------------------------------+
|  Who is diving?                  [English v] |
|  [ Log in ] [ Register ]   <- Register on    |
|                                              |
|  Your name                                   |
|  [ Ana Silva                              ]  |
|  This is how the scoreboard shows you.       |
|  Work email                                  |
|  [ ana.silva            | @syngenta.com   ]  |
|  Password                                    |
|  [ ********                               ]  |
|  Make up a new one just for this game.       |
|  8 characters or more.                       |
|                                              |
|  [ Create my player ]   [ Back ]             |
+----------------------------------------------+
```

Pick your team gains one helper line ("Not sure? Ask a colleague for their team's link, or
create your own.") and lists the teams with the most members first.

### 3.3 Language

A pill beside the sound pill on the title, and the same pill on the Account card. The first
visit follows the browser's language with no question asked. The choice lives in the browser's
storage, so a returning player on the same browser keeps it. On another browser the browser's
language decides again.

### 3.4 Name, team, rules, goals

- Name: on the Account card, first field, plain label.
- Team: the same picker and the same create card. Still required before the first dive.
- Rules and goals: the How to play screen, first dive only.

### 3.5 Server

Nothing. No field, no migration, no function.

### 3.6 What it removes

The second invite card. How to play before every dive. The wrong-tab error for new players. The
console's role-play text for guests.

### 3.7 Effort

| Part | Size |
| --- | --- |
| Account card: opening tab, field order, labels, taken email to Log in | S |
| Invite: join right after the account | S |
| How to play on the first dive only (one mark in browser storage) | S |
| Title guest state and the picker's helper line and order | S |
| Language pill on two screens (on top of 2.1) | S |

### 3.8 Risks

- It keeps the shape of the problem: a menu first, then three cards in a row with no sign of how
  many are left.
- The language pill is small. A Spanish reader whose browser is set to English may not find it.
- "Fullest teams first" makes big teams bigger.

### 3.9 Function limit and the Syngenta copy

10 function files stay 10. The Syngenta copy takes the code with no database step.

## 4. Alternative B: a guided first run (medium)

What Enrique described. A browser that has no player yet gets four short steps after the loading
screen, over the live tank, with a progress line. The menu comes after the first dive. Everyone
else goes straight to the menu.

### 4.1 The rule that picks the path

```
 Loading screen
      |
      v
 Has this browser a player (a session, or the "done" mark)? 
      |  yes                                   |  no
      v                                        v
 Title menu                         First run: 1 Welcome  2 You  3 Team  4 How it works
 START DIVE -> intro -> dive                   |
                                               v
                                        intro -> first dive -> End card -> Title menu
```

- The mark is one key in the browser's storage, written when step 4 ends.
- A logged-in player with no team (left a team, or closed the tab at step 3) lands on step 3.
- The server out of reach on a first visit: no first run (an account cannot be made). The title
  opens as today and offers a practice dive.
- Outside the open window: steps 1 to 3 run, step 4 ends on the menu with "The tank opens on
  ..." in place of the first dive.

### 4.2 Flow

New player, plain link:

| # | Step | Action |
| --- | --- | --- |
| 0 | Loading | wait |
| 1 | Welcome: one sentence of goal, the three languages, the browser's one preselected | click Start |
| 2 | You: name, work email, password | 3 fields, click Create my player |
| 3 | Team: search, list, or a new team | click Join |
| 4 | How it works: the goal, three ways to score, the keys | click Start my first dive |
| 5 | Intro | watch or skip |

5 screens, 4 clicks, 3 fields. The count equals A. What changes is the shape: one thing per
step, one orange button per step, a visible "2 of 4", and no menu, console, leaderboard or
news around it.

New player, invite link: step 1 says "Reef Raiders invited you" (click Start), step 2 (3 fields,
click), the team is joined and step 3 is skipped, step 4 names the team (click), intro.
4 screens, 3 clicks, 3 fields.

Returning player: Title (click START DIVE), intro. 2 screens, 1 click. A returning player on a
new browser: step 1 has "I already have a player: Log in", which opens the two-field Log in and
then the menu.

### 4.3 New screens

Step 1, Welcome:

```
+--------------------------------------------------------------------------------+
|                                                                                |
|                         [DEEP HARVEST logo]                                    |
|                                                                                |
|            Steer a small sub, find 5 hidden pieces and watch                   |
|            what GDM achieved in 2026. It takes about 10 minutes.               |
|                                                                                |
|            Choose your language                                                |
|            +-----------+   +-----------+   +-------------+                     |
|            | English * |   |  Español  |   |  Português  |                     |
|            +-----------+   +-----------+   +-------------+                     |
|                                                                                |
|                        [        Start        ]                                 |
|                                                                                |
|            I already have a player: Log in                                     |
|                                                         o . . .   1 of 4       |
+--------------------------------------------------------------------------------+
```

With an invite, the sentence under the logo becomes "Reef Raiders invited you to their team."
with the team's tile.

Step 2, You:

```
+--------------------------------------------------------------------------------+
|  Who is diving?                                                                |
|                                                                                |
|  Your name                                                                     |
|  [ Ana Silva                                  ]                                |
|  This is how the scoreboard shows you.                                         |
|                                                                                |
|  Work email                                                                    |
|  [ ana.silva                 | @syngenta.com  ]                                |
|                                                                                |
|  Password                                                                      |
|  [ ********                                   ]                                |
|  Make up a new one just for this game. 8 characters or more.                   |
|                                                                                |
|  [ Back ]                       [  Create my player  ]                         |
|                                                         . o . .   2 of 4       |
+--------------------------------------------------------------------------------+
```

Step 3, Team:

```
+--------------------------------------------------------------------------------+
|  Join your team                                                                |
|  Your best dive adds to your team's total.                                     |
|                                                                                |
|  [ Search for your team...                                        ]            |
|  +----------------------------------------------------------------+            |
|  | (tile) Basel Gang          16 of 20 members           [ Join ] |            |
|  | (tile) Reef Raiders         7 of 20 members           [ Join ] |            |
|  | (tile) Kelp Crew            3 of 20 members           [ Join ] |            |
|  | ...                                                            |            |
|  +----------------------------------------------------------------+            |
|                                                                                |
|  Your team is not here?   [ + Create a new team ]                              |
|  You can change team later from the team page.                                 |
|                                                         . . o .   3 of 4       |
+--------------------------------------------------------------------------------+
```

Create a new team opens today's create card: a name is enough, the icon and the colour are
picked at random and can be changed.

Step 4, How it works: today's How to play screen with three changes. The button reads "Start my
first dive". The player line names the team just joined. The progress line shows 4 of 4.

```
+--------------------------------------------------------------------------------+
|  Your mission: discover our 2026                                               |
|  +----------------------------+  +------------------------------------------+  |
|  | (art)                      |  | Steer the sub                            |  |
|  | Find the videos.           |  | [^][v] Forward and back  [<][>] Turn     |  |
|  | Watch them all.  +1,000    |  | [W][S] Rise and dive  [Space] Fire       |  |
|  | Extra points:              |  +------------------------------------------+  |
|  | Rings  Bugs  Challenges    |  | How you win                              |  |
|  +----------------------------+  | Watch all 5 videos. Grab extra points.   |  |
|                                  | Bring your team.                         |  |
|                                  +------------------------------------------+  |
|  Diving as Ana Silva for Reef Raiders        [ Back ] [ Start my first dive ]  |
|                                                         . . . o   4 of 4       |
+--------------------------------------------------------------------------------+
```

The title for a returning player is today's title, plus the language pill beside the sound pill.

### 4.4 Language

Step 1 holds the choice, as three large buttons with the browser's language already selected.
Most players only confirm it by clicking Start. A change reloads the page and comes back to
step 1 in the new language (about a second, see 2.1); nothing has been typed yet, so nothing is
lost. The choice is stored in the browser. A returning player keeps it, and changes it from the
pill on the title.

Later, if wanted: the language on the account (question 5), so a player on a new browser gets
their language after Log in.

### 4.5 Name, team, rules, goals

- Name: step 2, first field.
- Team: step 3, or skipped by an invite. Still required before the first dive.
- Goal: one sentence on step 1.
- Rules: step 4, the existing screen.

### 4.6 Server

Nothing is required. The first run uses today's `register`, `teams/list`, `teams/join`,
`teams/create`, `teams/invite` and `me`.

Optional, later: `players.lang` (migration 007, one nullable column), written by `register` and
by one new action inside `api/auth/[action].js`, read by `me`.

### 4.7 What it removes

For a new player: the title menu before the first dive, the guest console, the Log in tab, the
second invite card, the picker's "Finished" column. For a returning player: How to play before
every dive. The Account card and the Pick a team card stay in the code for the later cases
(Log in from the title, a player who left a team, the admin and team pages).

### 4.8 Effort

| Part | Size |
| --- | --- |
| The rule that picks the path (pure module, tested) and its wiring in the game flow | S |
| First-run shell: the frame, the progress line, Back, focus, Escape | M |
| Step 1 Welcome with the language buttons and the invite variant | S |
| Step 2 You (the Account card's form and checks, reused) | S |
| Step 3 Team (the picker's list and the create card, reused) | S to M |
| Step 4 (How to play with a new button and the progress line) | S |
| The fixes of 2.3 for the screens that stay | S |
| System map, tests, a pass at 1366 by 768 in three languages | M |

In all: M, on top of the shared language work.

### 4.9 Risks

- The click count does not drop against A. If players quit because of the email and password
  form itself, B only frames the same form better.
- A new path beside the old one: the Account card and the picker stay for later cases, so two
  sets of screens ask for the same things and must stay in step.
- A wizard that shows on the wrong visit annoys. The rule must never show it to a logged-in
  player with a team. Clearing the browser's storage alone must not bring it back (the session
  cookie decides first).
- Four steps in Spanish and Portuguese need the layout pass. The step screens are new, so they
  are built with room for longer text from the start.
- The 5 s loading minimum, then four steps, then a 10 s intro. The intro is the one wait left
  inside the path (question 3).

### 4.10 Function limit and the Syngenta copy

10 function files stay 10. The optional language action lives inside the auth file. The Syngenta
copy takes the code with no database step. Only the optional `players.lang` would need
`pnpm db:migrate` there.

## 5. Alternative C: dive first, sign up at the first piece (bold)

The player plays before the game asks for anything. The account comes when there are points
worth saving.

### 5.1 Flow

New player, plain link:

| # | Screen | Action |
| --- | --- | --- |
| 0 | Loading | wait |
| 1 | Welcome: the goal in one sentence, a language pill, one button | click Play |
| 2 | Intro | watch or skip |
| 3 | The dive, as a guest. The first 30 s teach the keys in the tank, one at a time | play |
| 4 | First piece found, its video watched: "Save your 1,000 points" | 3 fields, click Save my points |
| 5 | Team, on the same card | click Join |
| 6 | Back in the dive, now on the board | play |

Before the first dive: 1 screen, 1 click, 0 fields. In all: 3 clicks, 3 fields, the fields asked
after the player has seen a video and a score.

New player, invite link: the Welcome names the team (click Play), intro, dive, "Save your 1,000
points" with the team already set (3 fields, click). 2 clicks, 3 fields.

Returning player: Title (click START DIVE), intro, dive. 1 click.

"Later" on the save card keeps the dive going. The End card asks one more time. A guest who
never saves leaves no score.

### 5.2 New screens

Welcome (a first visit only; a returning player gets the title menu):

```
+--------------------------------------------------------------------------------+
|                                                    [English v]  [Song ||| M]   |
|                         [DEEP HARVEST logo]                                    |
|                                                                                |
|            Steer a small sub, find 5 hidden pieces and watch                   |
|            what GDM achieved in 2026.                                          |
|                                                                                |
|                        [         Play         ]                                |
|                                                                                |
|            I already have a player: Log in                                     |
+--------------------------------------------------------------------------------+
```

In the dive, the coach (one hint at a time, bottom center, replaced when the key is used):

```
+--------------------------------------------------------------------------------+
|  SCORE 0                                               pieces [1][2][3][4][5]  |
|                                                                                |
|                          (the tank, the sub)                                   |
|                                                                                |
|                 +--------------------------------------+                       |
|                 |  [^]  Press the Up arrow to move     |                       |
|                 +--------------------------------------+                       |
+--------------------------------------------------------------------------------+
```

Save your points (over the frozen tank, right after the first video's confetti):

```
+----------------------------------------------------+
|  Piece 1 of 5 found.  +1,000                       |
|  Save your points and get on the scoreboard        |
|                                                    |
|  Your name      [ Ana Silva                     ]  |
|  Work email     [ ana.silva     | @syngenta.com ]  |
|  Password       [ ********                      ]  |
|  Your team      [ Search or pick...           v ]  |
|                 + Create a new team                |
|                                                    |
|  [ Later ]                  [  Save my points  ]   |
+----------------------------------------------------+
```

### 5.3 Language

A pill on the Welcome, preselected from the browser, and on the title. Stored in the browser, as
in A. The coach hints and the save card come from the dictionaries.

### 5.4 Name, team, rules, goals

- Name and team: on the save card, after the first piece.
- Goal: one sentence on the Welcome.
- Rules: taught in the tank by the coach and by the crew radio that exists today. The How to
  play screen stays in the menu and leaves the path.

### 5.5 Server

This is the costly part. Today a run belongs to a player with a team, and the server trusts a
finish only against its own record of that run's video events. A guest's points can be saved
only if the server knew the run from its start.

- Migration 007: `players.email` and `players.password_hash` become nullable, plus
  `players.guest boolean`. Optional `players.lang`.
- Auth function, two new actions in the same file: `guest` (makes a guest player and its
  session cookie at Play) and `claim` (turns the guest into a full player: name, email,
  password; a taken email answers `email-taken`).
- Runs function: a guest may start a run without a team.
- Boards, team comms, the report and the admin's player list leave guests out.
- A clean-up of guest players that were never claimed (inside `me`, as expired sessions are
  cleaned today).
- Logging in on the save card with an existing account must move the guest's run to that
  player, or drop it. A rule to design.

### 5.6 What it removes

The account before the first dive. The team before the first dive. How to play from the path.
The title menu on the first visit. The guest console.

### 5.7 Effort

| Part | Size |
| --- | --- |
| Migration 007, the `guest` and `claim` actions, the guest rule in runs, boards and report | L |
| Welcome screen | S |
| The coach in the tank (a pure rule module for the steps, a HUD element) | M |
| The save card with the team choice, its Later, and the End card's second ask | M |
| The existing screens kept for Log in and later team changes, plus the fixes of 2.3 | S |
| Tests on the API (guest runs, claim, the merge rule) and the map | L |

In all: L, on top of the shared language work.

### 5.8 Risks

- The server makes a player row for every visitor who clicks Play, with no email. On the public
  host with no rate limiting (planned for Plan 5), that is an open door for junk rows.
- A form that interrupts the dive at its best moment. Some players will click Later and lose a
  seven-minute dive's points at the end. The End card's second ask softens it.
- A non-gamer dropped into a 3D tank with no rules screen may freeze. The coach has to be good,
  and it needs testing with real colleagues.
- The team board gets fewer members if players save without a team. The save card therefore
  keeps the team field.
- The largest change to code that checks runs, while the event is running.
- `flagReason` in `api/_lib/flag-run.js` is Enrique's function. A guest run that is claimed
  later must pass it unchanged.

### 5.9 Function limit and the Syngenta copy

10 function files stay 10 (the two actions live in the auth file). The Syngenta copy must run
`pnpm db:migrate` (007) before it serves this code. Without it, `register` and `me` fail.

## 6. Comparison

| | Today | A Straighten | B Guided first run | C Dive first |
| --- | --- | --- | --- | --- |
| New player, plain link: screens before the dive | 5 | 5 | 5, as numbered steps | 2 |
| Clicks before the dive | 5 | 4 | 4 | 1 |
| Fields before the dive | 3 | 3 | 3 | 0 (3 after the first piece) |
| New player, invite link: clicks | 6 | 3 | 3 | 2 |
| Returning player: clicks | 2 | 1 | 1 | 1 |
| Things on screen at the first decision | 6 | 4 | 1 | 1 |
| Shows how much is left | no | no | yes | not needed |
| Language choice | none | small pill | a step of the path | small pill |
| Returning player keeps the language | n/a | browser storage | browser storage | browser storage |
| Server change | | none | none | migration 007, 2 actions, run and board rules |
| Function files (limit 12) | 10 | 10 | 10 | 10 |
| Syngenta copy | | code only | code only | code plus a database step |
| Effort beyond the language work | | S | M | L |
| Largest risk | | the shape stays | the form is still the form | server change during the event |
| Matches Enrique's description | | partly | yes | goes past it |

### Recommendation

➡️ Alternative B, built to contain A's fixes (section 2.3).

- It is the path Enrique described: after loading, a short first run with the language, the
  name, the team, the rules and the goal, then the first dive. Returning players get the menu.
- It needs nothing from the server. It can ship while the event runs, and the Syngenta copy
  takes it with no database step.
- It gives the language choice a real place. A pill in a corner is the weakest part of A and C
  for the players this is for.
- A's fixes are the first tasks of B's plan. If time runs out after them, what exists is
  alternative A, already better than today.

What changes if this is wrong: B assumes players are lost in the choices, and are willing to
make an account once the path is clear. If the real loss is at the email and password form, B
moves little, and C is the fix. Two things limit the cost. The database can answer the question
before any building (question 7). And B's steps 2 and 3 are the same form and list that C's
save card needs, so the work carries over.

## 7. Open questions for Enrique

Only questions whose answer changes the design.

1. Must a player still give a work email and a password before playing? Your description names
   a name and a team, not an account. Call made: yes, kept as today, because the email is the
   player's identity on the board and in the organizers' report, and the password stops a
   colleague from playing as someone else. Cost if wrong: the largest stall stays in A and B.
   Dropping the password later is server work (medium), and the choice between B and C leans
   to C.
2. Is a team required before the first dive? Call made: yes in A and B, as today. Cost if
   wrong: one extra step for players who do not know their team. Making it optional is small:
   one gate in `api/runs/index.js`, a "Decide later" on step 3, and the title asking again
   after the dive. The player board already lists players without a team.
3. The intro video plays on every dive from the title (your call of 2026-10-05). Keep it for
   returning players? Call made: kept. Cost if wrong: a returning player waits 10 s or clicks
   Skip each time. Playing it on the first dive only is a small change.
4. How to play before a dive: first dive only, and from the menu after that? Call made: yes.
   Cost if wrong: one mark in browser storage to remove; nothing else changes.
5. Where does the language live: in the browser only, or on the account too? Call made: browser
   only. Cost if wrong: a player on a second laptop sees the browser's language until they use
   the pill. Putting it on the account is small, and the Syngenta copy then needs migration 007.
6. After a new invitee makes an account, do they go straight to How it works and the first
   dive, or to the menu? Call made: straight on. Cost if wrong: one screen order to change.
7. Can you pull three numbers from the production database before a choice is made: players
   with no team, players with a team and no run, and runs with no video? They show where
   colleagues quit today. No call needed. If most losses are before an account exists, the
   database cannot show them, and that itself points to C.
8. Do the quiz, the news and the videos stay English, with one line saying so in Spanish and
   Portuguese? Call made: yes, as the multilingual proposal recommends. Cost if wrong: the quiz
   pays up to 4,000 points a dive in a language some players read slowly. Translating it is
   large (a column, the admin page, 40 questions twice).
9. Is this for the event that is running now, or for the next edition? Call made: for now,
   which rules out C on risk. Cost if wrong: for a next edition, C deserves a real look, with
   time to test the coach on colleagues.

## Calls made beyond the questions

- The picker shows language names, never flags.
- The first run sits over the live tank, in the style of the cards that exist.
- The first-run mark is one key in the browser's storage. The session cookie is checked first.
- Admin page, team page and the CSV are out of scope. The team page gets the language pill with
  the shared language work.
- Outside the open window the first run still makes the player and the team, then ends on the
  menu.
- The 5 s minimum of the loading screen stays, except after a language change.

## Could not determine

- Real drop-off numbers (question 7).
- Whether `how-to-play-3.jpg` (the win art) contains words. If it does, they stay English.
- How the Syngenta copy's sign-in address looks to its players. The worry about typing a
  password on an outside host may not apply there.

## Left to the builder

The exact wording in three languages (a native reader per language decides), the progress
line's look, key names in the dictionaries, the name of the browser storage key, and the order
of teams on step 3.
