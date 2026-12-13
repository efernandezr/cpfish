# Guided first run and three languages: Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** A browser that has never held a player gets four short steps after the loading screen (Welcome with the language, You, Team, How it works) and then its first dive; everyone else gets the title menu. Every player-facing screen speaks English, Spanish or Portuguese (Brazil).

**Architecture:** A pure rule (`src/game/language.js`) picks the language once per page load; a small language block (`src/ui/lang/`) holds one dictionary per language and the `Intl` formatting, and `src/ui/copy.js` keeps its export names but builds every player string from that block. A change of language writes the browser's storage and reloads the page with the loading minimum skipped. A second pure rule (`src/game/first-run.js`) decides, from the server's `me` answer first and a browser mark second, whether the first run shows; a shell (`src/ui/first-run.js`) runs steps 1 to 3 over the live tank on parts shared with the Account card and Pick a team, and step 4 is the How to play screen in a new state. No server change.

**Tech Stack:** JavaScript ES modules, Three.js, Vite, Vitest (jsdom per file), the browser's `Intl`, serverless functions untouched, Postgres untouched.

**Spec:** `docs/specs/2026-12-13-onboarding-ux-design.md` (approved 2026-12-13; its "Decisions taken for the build" table overrides its body; the build is Alternative B, section 4, plus section 2). Language mechanism: `docs/specs/2026-12-11-multilingual-design.md`, phases 1 and 2 cut to `en`, `es`, `pt-BR` (no Chinese, French, German, AZERTY or migration 007). Mockups: `docs/specs/2026-12-13-onboarding-ux-mockups.html` (the B column, the three-language row, B1 with an invite). Read the spec before any task.

**Base:** `plan-2` at 6359a18 plus the spec commits d75dec1, fa51856 and 346b25b, on branch `onboarding` in the worktree `/Users/enriquefernandez/AI-dev/CPFish/.claude/worktrees/onboarding`. 1428 tests and the build green at the base.

## Global Constraints

- Work only in the worktree above, on branch `onboarding`. Never touch the main checkout. Never push. Nothing merges into `plan-2` without Enrique's word. Deploying is out of scope.
- Node 22: prefix shell commands with `export PATH="$HOME/.nvm/versions/node/v22.23.1/bin:$PATH" &&`.
- The API tests need the local database: `pnpm db:up` (Docker, port 5434; `open -a Docker` first if it is down), then `pnpm db:migrate`. `pnpm test` runs everything.
- No em dashes or en dashes anywhere: dictionaries, copy, code comments, docs, commit messages.
- Every tunable number goes in `shared/config.js`.
- Every user-facing string reaches the screens through `src/ui/copy.js`, which builds it from the dictionaries in `src/ui/lang/`. `copy.js` keeps all of its export names and shapes; new exports may be added, none removed or renamed.
- English is the fallback: a key missing in `es` or `pt-BR` shows the English line. The test environment picks English, so the existing tests stay green in English. Only the tests whose English copy or behaviour changes on purpose (named in Tasks 7 to 9) are edited.
- Rule modules in `src/game/` and `shared/` stay pure (no Three.js, no DOM, no storage) and unit tested. Storage helpers live in `src/net/session.js`.
- Change `src/game/game.js` by editing the current file, never by pasting a listing.
- `docs/system-map.md` changes in the same commit as any change that adds, removes or rewires a block (Tasks 2, 5 and 8 name it).
- `scoreRun` (`shared/scoring.js`) and `flagReason` (`api/_lib/flag-run.js`) are Enrique's: untouched.
- No migration and no server change: nothing under `api/` or `db/` changes, and `find api -name '*.js' -not -path 'api/_lib/*' | wc -l` stays 10.
- Not translated: the logo and every image, brand names (Deep Harvest, GDM, Syngenta, Insyders, Lynx Marketing, Lighthouses, VIRESTINA, Authence), the five zone team names, team names, nicknames and player names, the quiz questions, the news and the videos. The admin page and the organizers' CSV stay English.
- Spanish is neutral Latin American with `tú`; Portuguese is Brazilian with `você`. Both are Claude's drafts for a native reader (spec decision 10).
- Browser checks are the controller's, on its own port 3005: from the worktree, `pnpm db:up && pnpm db:migrate && node scripts/dev-full.js 3005`, then `http://localhost:3005`. Implementer subagents have no browser; their tasks end at tests and the build. Local test players are named `firstrun.*@syngenta.com`; their password lives in the ledger, never in a commit.
- Commits end with a blank line and `Co-Authored-By: Claude Opus 5.5 <noreply@anthropic.com>`.

## Review Focus

Each line names the condition, what a person expects, and the task whose tests pin it.

1. A logged-in player with a team never sees the first run, also with the browser's storage cleared: the session decides before the mark (Task 6 rule tests; Task 8 browser check c).
2. The session cookie is checked before the storage mark: with no cached player and team, the decision waits for the fresh `me` answer and never reads "no mark" as "new player" while the server says otherwise (Task 6 `firstRunStart` table; Task 8 wiring).
3. The server out of reach on a first visit: no first run, the title opens as today and Start plays a practice dive (Task 6 `offline` rows; Task 8 browser check e, the database stopped).
4. Outside the open window: steps 1 to 3 run, step 4 says when the tank opens (or closed) and ends on the menu; an admin still gets Start my first dive (Task 8 How to play tests and browser check f).
5. An invite link: a guest sees the team on step 1, is joined right after step 2, skips step 3 and sees the team on step 4; a player already in a team keeps it, sees the invite card's line and never the first run; a full or unknown code lands on step 3 with its line (Task 6 `afterAccount` table; Task 8 browser checks g and h; Task 9 for the title path).
6. Escape and Back on every step do what the table in Task 6 says, and Escape never reaches the tank's pause (Tasks 6, 7 and 8 tests).
7. Focus lands on the step's first control on every mount: Start, the first field, the search box or the first Join, the primary button (Tasks 6, 7 and 8 tests).
8. Longer Spanish and Portuguese text fits the tight spots: the title's menu bar, the Bridge console, the HUD hint and the crew radio (Task 4 length budgets; Task 10 pixels at 1366 by 768 and 1440 by 900).
9. Copy values are read when modules load: a change of language reloads the page, drops `?lang=` from the address so the choice sticks, and skips the 5 s loading minimum once (Task 5 tests and browser check).
10. A language change on step 1 comes back to step 1 in the new language with a pending invite code still kept (Task 5 switch test; Task 8 browser check g).

## Plan decisions

Calls the spec does not settle. Each says what it costs if wrong.

- **P1** The admin page is always English: the language rule answers `en` on `/admin.html`, and admin-only exports stay literal English at the end of `copy.js`, outside the dictionaries. Cost if wrong: moving those entries into the dictionaries later (about 124 lines per language).
- **P2** Dictionary keys follow one mechanical convention (Task 2). Cost if wrong: renames only.
- **P3** `t()` throws on a key English lacks, so a typo fails the tests instead of showing a key. Cost if wrong: none in production, the parity test catches every gap first.
- **P4** Numbers use `Intl.NumberFormat` with `useGrouping: 'always'` (`en-US`, `es`, `pt-BR`); dates use `en-GB`, `es`, `pt-BR`; `{count}` in a plural line is formatted the same way. English output stays byte for byte as today. Cost if wrong: one locale string in config.
- **P5** Language names are written in their own language and are the same in every dictionary (`English`, `Español`, `Português`), as literals in `copy.js`. No flags.
- **P6** `index.html` carries a copy of the rule in an inline script (for `<html lang>` and the loading word before the bundle); a test runs that script in jsdom against the same case table as the module. Cost if wrong: drift shows a wrong loading word for a second, and the test catches it.
- **P7** A language change writes the choice, sets a one-time flag in `sessionStorage`, drops `lang` from the address and reloads with `location.replace`. The flag zeroes the loading minimum on that load only.
- **P8** The language pill sits on the title (beside the sound pill) and the team page header; the first run has step 1's buttons; the Account card gets no pill. Cost if wrong: one more mount of the same pill.
- **P9** Step 1's languages are three plain buttons with `aria-pressed`; a click on another language reloads at once. Not a radio group, because arrow keys would reload. Cost if wrong: markup only.
- **P10** The first-run mark (`config.net.storageKeys.firstRun`, `deep-harvest-first-run`) is written when step 4 ends (dive or menu), when How to play's Dive in starts a first dive from START DIVE, and when a Log in inside the first run finds a team. A browser "held a player" when it had a cached `me` with a player at boot, or a player logs in during this load. A guest with the mark or a held player gets the title. Cost if wrong: an old player whose cookie expired gets the menu instead of the first run (they have Log in there), which is the safer side.
- **P11** Fast path: a cached `me` with a player and a team at boot opens the title at once, as today. Otherwise the decision waits for the `me` call started at boot (under the loading screen, at most `config.net.timeoutMs`). Cost if wrong: on a slow server a new visitor sees the bare tank for a few seconds before step 1.
- **P12** Back and Escape per step: step 1 has no Back and ignores Escape; step 2 Back goes to step 1 keeping the name and the email (not the password); step 3 gets a Back to the menu (the mockup has none); step 4 Back goes to the menu without the mark. Cost if wrong: one handler per step.
- **P13** The progress line always counts 4 steps; with an invite, step 3 shows as done when it is skipped.
- **P14** Step 3 orders teams with room first, by members from most to fewest, then by display name and id; full teams last. The search box follows `config.teams.listSearchFrom`, as in the picker. Cost if wrong: one sort function.
- **P15** `src/ui/account-form.js` is extracted from `account-screen.js` and `src/ui/team-list.js` from `team-picker.js`, so the cards and the steps share one form and one list (spec risk 4.9). Cost if wrong: a larger diff in Task 7, nothing visible.
- **P16** The plain labels of 2.3 apply to the Account card too: Your name first, its new hint, the new password hint, Create my player. Their tests change on purpose in Task 7.
- **P17** A taken email moves the form to Log in with the email kept and the line "That email already has a player. Type its password to log in."
- **P18** A logged-in player without a team at boot lands on step 3 (with a pending invite, the existing invite card comes first); after the join, step 4 if the browser has no mark, else the menu.
- **P19** From the title path (a guest with the mark), the invite card's Log in or register is followed by the join at once (no second card), then How to play if the browser has no mark, the intro and the dive (decision 6). A player already logged in who clicks Join stays on the title, as today.
- **P20** The "in English" line shows on the quiz card, the news drawer and the video player; its English value is an empty string, so English shows nothing.
- **P21** A fixed glossary for the drafts (Task 4); the Marco joke is translated and flagged for Enrique at Stop O1, since it names a colleague.
- **P22** The CSV export and import scripts of the multilingual phase 2 are deferred: reviewers read in the game through `?lang=`. Cost if wrong: one small task later.
- **P23** Length budgets in characters stand in for pixels in the tests; Task 10 checks the pixels.
- **P24** No URL parameter forces the first run; the controller uses a private window or cleared site data. Only `index.html` carries the early lines; `team.html` sets `<html lang>` from its bundle.
- **P25** The intro preloads when step 4 opens.

---

### Task 1: The language rule and the early lines in index.html

**Files:**
- Create: `src/game/language.js`, `tests/game/language.test.js`, `tests/game/language-cases.js`, `tests/ui/index-language.test.js`
- Modify: `shared/config.js` (a `languages` block), `index.html` (one inline script after the loading markup)
- Test: `tests/shared/config.test.js`

**Interfaces:**
- Produces in `shared/config.js`:
  ```js
  languages: {
    supported: ['en', 'es', 'pt-BR'],
    fallback: 'en',
    aliases: { pt: 'pt-BR' },          // a base language that maps to a supported code
    englishOnlyPaths: ['/admin.html'],
    storageKey: 'deep-harvest-lang',   // localStorage: the player's choice
    reloadKey: 'deep-harvest-lang-reload', // sessionStorage: skip the loading minimum once
    numberLocales: { en: 'en-US', es: 'es', 'pt-BR': 'pt-BR' },
    dateLocales: { en: 'en-GB', es: 'es', 'pt-BR': 'pt-BR' },
  },
  ```
- Produces in `src/game/language.js` (pure):
  - `matchLanguage(tag, languages): string | null`: case-insensitive exact match on `supported`, else the base before `-` matched or mapped through `aliases`; anything else null.
  - `pickLanguage({ search, stored, browser, pathname }, languages): string`: `englishOnlyPaths` gives the fallback; then a valid `?lang=`; then a valid stored value; then the first entry of `browser` (an array) that matches; then `fallback`.
  - `searchWithoutLang(search): string`: the search string without any `lang` parameter, the others kept as written, `''` when none remain (split by hand like `takeJoinCode` in `src/game/invite.js`, so a bare flag such as `debug` stays `debug`).

- [ ] **Step 1: Write the rule tests**

`tests/game/language-cases.js` exports `CASES`, an array of `{ name, search, stored, browser, expected }` shared with Task 1's page test. At least: `?lang=es` beats stored `pt-BR` and browser `en`; `?lang=xx` is ignored; stored `pt-BR` beats browser `es-MX`; stored `garbage` is ignored; browser `['zh-CN', 'pt-PT', 'es']` gives `pt-BR`; browser `['es-419']` gives `es`; browser `['EN-gb']` gives `en`; nothing at all gives `en`.

`tests/game/language.test.js`:
- `matchLanguage maps tags to the three languages`: `es-MX` to `es`, `ES` to `es`, `pt-PT` to `pt-BR`, `pt` to `pt-BR`, `pt-br` to `pt-BR`, `en-GB` to `en`; `zh-CN`, `''` and `undefined` to null.
- `pickLanguage follows the order address, storage, browser, English` over every row of `CASES` with `pathname: '/'`.
- `the admin page is always English`: `pickLanguage({ search: '?lang=es', stored: 'es', browser: ['es'], pathname: '/admin.html' }, config.languages)` is `'en'`.
- `searchWithoutLang drops only lang`: `'?lang=es&debug'` gives `'?debug'`, `'?lang=es'` gives `''`, `'?debug&lang=pt-BR&low'` gives `'?debug&low'`, `''` gives `''`.

`tests/shared/config.test.js`: `lists the three languages with English as the fallback` (`supported` equals `['en', 'es', 'pt-BR']`, `fallback` is `'en'`, both locale maps have exactly the supported keys).

- [ ] **Step 2: Run them and see them fail**

Run: `pnpm test tests/game/language.test.js tests/shared/config.test.js`
Expected: FAIL, module and config block missing.

- [ ] **Step 3: Implement the config block and `src/game/language.js`**

- [ ] **Step 4: Write the page test**

`tests/ui/index-language.test.js` (`// @vitest-environment node`, builds its own `JSDOM` from the `jsdom` package with `runScripts: 'dangerously'`, the `url` carrying the case's search, and `beforeParse` setting `localStorage` and `navigator.languages`):
- `the early lines pick the same language as the rule` for every row of `CASES`: `document.documentElement.lang` equals `pickLanguage(...)` and `#loading-label` reads `Loading`, `Cargando` or `Carregando` for `en`, `es`, `pt-BR`.
- `the early lines read the configured storage key`: the inline script's text contains `config.languages.storageKey`.
- `the early lines survive a browser that refuses storage` (a `localStorage` getter that throws): the page keeps `lang="en"` and `Loading`.

- [ ] **Step 5: Add the inline script to `index.html`**

One classic `<script data-lang-rule>` right after the `#loading` block, before the module script: the same order as `pickLanguage` (no admin path), everything inside `try`, writing `document.documentElement.lang` and the label's text from a three-entry word table. A one-line comment says `src/game/language.js` is the source and `tests/ui/index-language.test.js` keeps them equal.

- [ ] **Step 6: Run everything**

Run: `pnpm test && pnpm build`
Expected: all pass (the existing `index.html` tests in `tests/ui/copy.test.js` included), build green.

- [ ] **Step 7: Commit**

```bash
git add shared/config.js src/game/language.js index.html tests
git commit -m "Pick the player's language once per load, before the bundle too"
```

### Task 2: The language block and the first half of the English dictionary

**Files:**
- Create: `src/ui/lang/index.js`, `src/ui/lang/en.js`, `tests/ui/lang.test.js`
- Modify: `src/ui/copy.js` (from the top through `quizWrongLine`), `docs/system-map.md` (a Language block row)

**Interfaces:**
- Consumes: Task 1's `pickLanguage`, `config.languages`.
- Produces in `src/ui/lang/index.js`:
  - `DICTIONARIES`: `{ en }` now; Task 4 adds `es` and `'pt-BR'`.
  - `createTranslator(code, { dictionaries = DICTIONARIES, languages = config.languages } = {})` returns `{ language, t, formatNumber, formatDate, upper }`:
    - `t(key, params = {})`: the active dictionary's entry, else English's; throws `Error('Unknown copy key: <key>')` when English has none (P3). A string entry has its `{slot}` names replaced by `params`. A plural entry is an object of `Intl.PluralRules` categories (`one`, `many`, `other`, ...); `params.count` picks the form through `new Intl.PluralRules(language).select(count)`, falling back to `other`, and `{count}` is written with `formatNumber`.
    - `formatNumber(n)`: `Intl.NumberFormat(numberLocales[language], { useGrouping: 'always' })`.
    - `formatDate(iso, options)`: `new Date(iso).toLocaleDateString(dateLocales[language], options)`.
    - `upper(text)`: `text.toLocaleUpperCase(language)`.
  - `language`, `t`, `formatNumber`, `formatDate`, `upper`: one translator made at module load from `pickLanguage` over `globalThis.location`, `localStorage[config.languages.storageKey]` and `navigator.languages` (falling back to `[navigator.language]`), every read inside `try`; with no browser the fallback.
- Produces in `src/ui/lang/en.js`: `export default { ... }`, one flat object.

Key convention (P2), so later tasks and the length budgets name keys the same way: drop the `_COPY` or `_CARD` suffix and write the export in lowerCamel (`TITLE_COPY.start` is `title.start`, `PAUSE_CARD.lines` is `pause.lines.0`, `BONUS_PAUSE_CARD` is `bonusPause`, `END_CARD` is `end`, `NET_COPY` is `net`); nested properties by dots; array items by their `id` when they have one (`DIVE_NOTES` item `bugs` is `notes.bugs`, `CONTROLS_KEYS` item `move` is `controlsKeys.move.label` and `.howToLabel`), else by index (`bridge.noTeam.0`); a function export by its own name (`piecesFoundLabel`), a function inside an object by its path (`bridge.captain`); a constant export by its name (`controlsLine`, `ringToast`).

Kept as literals in `copy.js`, outside the dictionaries: `TITLE_COPY.name`, `tagline`, `logoAlt`, `gdmLogoAlt`, `syngentaLogoAlt` and `menuCursor` (brand words the logo paints), `PROJECTOR_TITLE` (a campaign name), key-cap symbols (the arrows, `W`, `S`, `H`, `Esc`, `M`).

- [ ] **Step 1: Write the language block tests**

`tests/ui/lang.test.js` (jsdom), with small dictionaries passed to `createTranslator`:
- `fills the slots of an English line`: `{ 'a.hi': 'Hi {name}' }` and `t('a.hi', { name: 'Ana' })` is `'Hi Ana'`.
- `falls back to English for a key the language lacks` (an `es` dictionary without `a.hi`).
- `throws on a key English does not have`.
- `picks the plural form`: `{ 'a.v': { one: '{count} video', other: '{count} videos' } }`; en count 1 is `'1 video'`, count 2 `'2 videos'`, count 1000 `'1,000 videos'`; es with `{ one, many, other }` count 1000 is `'1.000 ...'` in the form `Intl.PluralRules('es')` selects.
- `formats numbers with grouping always`: en `1000` is `'1,000'`, es `1000` is `'1.000'`, pt-BR `1000` is `'1.000'`.
- `formats dates with the language's date locale`: `formatDate('2026-12-07T12:00:00Z', { day: 'numeric', month: 'long' })` is `'7 December'` in en and `'7 de diciembre'` in es.
- `upper follows the language`.
- `the module's language is English in the test environment`: the exported `language` is `'en'`.

- [ ] **Step 2: Run them and see them fail**

Run: `pnpm test tests/ui/lang.test.js`
Expected: FAIL, module missing.

- [ ] **Step 3: Implement `src/ui/lang/index.js` and an `en.js` that starts empty**

- [ ] **Step 4: Move the first half of `copy.js` into `en.js`**

From the top of `copy.js` through `quizWrongLine`: every player string becomes a key in `en.js` and its export reads `t(...)`. Values stay byte for byte what they are today. `formatScore` keeps its name and calls `formatNumber`; `plural(...)` call sites become plural entries; the file's header comment says the strings come from the dictionaries. No caller changes.

- [ ] **Step 5: Run everything**

Run: `pnpm test && pnpm build`
Expected: all pass with no edit to any existing test.

- [ ] **Step 6: Add the Language block to `docs/system-map.md` and commit**

A row: the rule (`src/game/language.js`) and the early lines in `index.html`; the block (`src/ui/lang/`) with one dictionary per language, `t()`, numbers, dates and plurals by `Intl`; `copy.js` the one door; the choice in `localStorage`; English the fallback; the admin page English.

```bash
git add src/ui/lang src/ui/copy.js tests/ui/lang.test.js docs/system-map.md
git commit -m "Language block and the first half of the English dictionary"
```

### Task 3: The rest of the English dictionary and the parity tests

**Files:**
- Create: `tests/ui/dictionaries.test.js`
- Modify: `src/ui/copy.js` (from `ACCOUNT_COPY` to the end), `src/ui/lang/en.js`, `src/ui/dive-radio.js:83`, `src/ui/end-card.js:226`, `src/pages/team-page.js:101` and `:260`
- Test: `tests/ui/copy.test.js`

**Interfaces:**
- Consumes: Task 2's `t`, `formatNumber`, `formatDate`, `upper`, `DICTIONARIES`.
- Produces in `copy.js` (new exports; the four caller glue sites use them so a translator controls word order):
  - `radioLiveLine(note)`: today `'Lookout · alert: <text>'`.
  - `shareFallbackLine(text)`: today `'<SHARE_COPY.failed> <text>'`.
  - `confirmLabel(label)`: today `'<label>: Sure?'`.
- Produces: every export whose only importer is `src/pages/admin-page.js` (`ADMIN_COPY`, `newsMeta`, `QUIZ_BALLOON_CORNERS`, `questionsNote`, `questionsCount`, `questionMeta`, `balloonFull`, `charCount`, `teamsCount`, `playersCount`, `whoLine`, `reportError`; confirm with `grep -rn` before moving) moves, unchanged and literal, under a final `// Admin page: English only (P1)` marker at the end of `copy.js`. `formatDay`, `windowBarTag`, `newsDate` and `diveTime` use `formatDate`; the Bridge console's capitals use `upper`.

- [ ] **Step 1: Write the dictionary tests**

`tests/ui/dictionaries.test.js`, generic over `DICTIONARIES` (only `en` until Task 4):
- `every language has exactly the keys English has`.
- `every translation uses the same slots as its English line` (for a plural entry, the union over its forms).
- `every plural entry has the forms Intl.PluralRules lists for its language` (`new Intl.PluralRules(code).resolvedOptions().pluralCategories`, read at run time, not typed in).
- `no dictionary holds an em dash or an en dash`: each file's text does not match `/[\u2013\u2014]/`.
- `no value is empty except the in-English lines` (the allowlist starts empty; Task 4 adds its three keys).

In `tests/ui/copy.test.js` add `copy.js keeps only brand and symbol literals above the admin block`: read the file, cut at the admin marker, drop `//` comment lines, collect quoted and template literals holding a letter and a space; each must be in the allowlist `['Deep Harvest', 'Dive into the GDM year', 'Deep Harvest: Dive into the GDM year', 'GDM, Global Digital Marketing', 'GDM Crazy 2026']`. Add `glue lines read as before`: `radioLiveLine` of the swarm note, `shareFallbackLine('x')` and `confirmLabel('Remove')` give today's strings.

- [ ] **Step 2: Run them and see the literal test fail**

Run: `pnpm test tests/ui/dictionaries.test.js tests/ui/copy.test.js`
Expected: FAIL on the literals still in the second half.

- [ ] **Step 3: Move the second half into `en.js`, add the three glue exports, move the admin block, and change the four call sites**

- [ ] **Step 4: Run everything**

Run: `pnpm test && pnpm build`
Expected: all pass with no edit to any existing assertion.

- [ ] **Step 5: Commit**

```bash
git add src/ui src/pages/team-page.js tests/ui
git commit -m "English dictionary complete; copy.js builds every player string from it"
```

### Task 4: Spanish and Portuguese drafts, length budgets, the in-English lines

**Files:**
- Create: `src/ui/lang/es.js`, `src/ui/lang/pt-BR.js`, `tests/ui/lang-es-pt.test.js`
- Modify: `src/ui/lang/index.js` (register both), `src/ui/lang/en.js`, `src/ui/copy.js` (`QUIZ_COPY.inEnglish`, `NEWS_COPY.inEnglish`, `VIDEO_COPY.inEnglish`), `src/ui/quiz-card.js`, `src/ui/news-drawer.js`, `src/ui/video-modal.js`, `src/styles.css`
- Test: `tests/ui/dictionaries.test.js`, `tests/ui/index-language.test.js`, `tests/ui/quiz-card.test.js`, `tests/ui/news-drawer.test.js`, `tests/ui/video-modal.test.js`

**Interfaces:**
- Consumes: Task 3's complete `en.js` and the parity tests.
- Produces: `DICTIONARIES` is `{ en, es, 'pt-BR': ptBR }`. Each new file opens with `// DRAFT by Claude, 2026-12-13. A native reader checks every line before any deploy (spec decision 10).`
- Produces: `inEnglish` lines, `''` in English. Spanish `'Las preguntas están en inglés.'` / `'Las noticias están en inglés.'` / `'Video en inglés.'`; Portuguese `'As perguntas estão em inglês.'` / `'As notícias estão em inglês.'` / `'Vídeo em inglês.'`. The quiz card shows its line under the question, the drawer under its title, the player under its title, each only when the line is not empty.

Glossary for both drafts (P21; native readers may change it):

| English | Spanish | Portuguese (Brazil) |
| --- | --- | --- |
| dive (noun), to dive | inmersión, bucear | mergulho, mergulhar |
| piece | pieza | peça |
| Golden Egg | Huevo de Oro | Ovo de Ouro |
| Challenge | Desafío | Desafio |
| captain | capitán | capitão |
| ring, chain | anillo, cadena | anel, corrente |
| bugs, pests | bichos, plagas | insetos, pragas |
| team | equipo | equipe |
| leaderboard, scoreboard | clasificación, tabla de puntos | classificação, placar |
| crew radio | radio de la tripulación | rádio da tripulação |
| Bonus dive | inmersión extra | mergulho bônus |

Tone: rewrite a joke so it is funny or drop it, never word for word. Step 2's lines in the mockups' three-language row are the starting drafts (`¿Quién se sumerge?`, `Crear mi jugador`, `Quem vai mergulhar?`, `Criar meu jogador` and the rest).

Length budgets, in characters (P23), checked for `es` and `pt-BR` (English already fits):

| Keys | Max |
| --- | --- |
| `controlsLine` | 84 |
| `title.start`, `title.howTo`, `title.leaderboard`, `title.share` | 14 each |
| `bridge.guest.text` | 56 |
| `bridge.unranked` | 34 |
| `bridge.offline` | 30 |
| `bridge.noTeam.0`, `bridge.noTeam.1` | 16, 24 |
| `bridge.comms.noTeam`, `bridge.comms.guest`, `bridge.comms.practice` | 44, 40, 32 |
| `notes.*` (every crew radio note) | 80 |
| `sound.names.*`, `sound.nudge` | 20, 24 |
| `net.practice`, `net.pending` | 46 each |

- [ ] **Step 1: Write the tests**

In `tests/ui/dictionaries.test.js`: `keeps the tight spots inside their budgets` over the table above, for `es` and `pt-BR`. Add the three `inEnglish` keys to the empty-value allowlist (English only).
In `tests/ui/index-language.test.js`: `the loading words match the dictionaries` (the inline table's three words equal each dictionary's `loading.label`).
`tests/ui/lang-es-pt.test.js` (jsdom; `vi.resetModules()`, `window.history.replaceState({}, '', '/?lang=es')`, then `await import('../../src/ui/copy.js')`):
- `copy.js speaks Spanish under ?lang=es`: `TITLE_COPY.start` equals `es.js`'s `title.start`, `formatScore(25600)` is `'25.600'`, `TITLE_COPY.name` is still `'Deep Harvest'`.
- the same for `pt-BR`.
- `an unknown ?lang= keeps English`.
In the quiz card, news drawer and video modal tests: `shows the in-English line only when the copy has one` (English: no element; a stubbed non-empty line: one element with it).

- [ ] **Step 2: Run them and see them fail**

Run: `pnpm test tests/ui`
Expected: FAIL, dictionaries and keys missing.

- [ ] **Step 3: Write `es.js` and `pt-BR.js` and register them; add the in-English lines and their elements**

- [ ] **Step 4: Run everything**

Run: `pnpm test && pnpm build`
Expected: all pass. `grep -c "" src/ui/lang/es.js src/ui/lang/pt-BR.js` close to `en.js`.

- [ ] **Step 5: Commit**

```bash
git add src/ui tests/ui src/styles.css
git commit -m "Spanish and Portuguese (Brazil) drafts for a native reader"
```

### Task 5: The language pill and the quick reload

**Files:**
- Create: `src/ui/language-pill.js`, `src/ui/language-switch.js`, `tests/ui/language-pill.test.js`, `tests/ui/language-switch.test.js`
- Modify: `src/game/loading.js`, `src/net/session.js`, `src/main.js`, `src/ui/title-screen.js`, `src/game/game.js` (passes the pill's options to the title), `src/pages/team.js`, `src/pages/team-page.js` (the pill in the header), `src/ui/copy.js` and the three dictionaries (`LANGUAGE_COPY`), `src/styles.css`, `docs/system-map.md`
- Test: `tests/game/loading.test.js`, `tests/net/session.test.js`, `tests/ui/title-screen.test.js`, `tests/pages/team-page.test.js`

**Interfaces:**
- Consumes: Task 1's `searchWithoutLang`, `config.languages`; Task 2's `language`.
- Produces:
  - `LANGUAGE_COPY = { names: { en: 'English', es: 'Español', 'pt-BR': 'Português' }, label, pill(name) }`: `names` literal (P5); `label` is `'Language'`; `pill` the button's accessible name, `'Language: English. Choose another'`.
  - `createLanguagePill(container, { current, languages, onPick, doc }) => { element, destroy }`: a button naming `current`; a click opens a list of the three names (the current one marked `aria-current`); a click on another calls `onPick(code)` once; on the current one, or Escape (stopped from reaching `window`), closes the list.
  - `switchLanguage(code, { storage, session, location, languages })`: writes `languages.storageKey`, sets `languages.reloadKey` to `'1'` in `session`, then `location.replace(pathname + searchWithoutLang(search) + hash)`. Storage refusals are caught; the reload still happens.
  - `takeReloadFlag(session, key): boolean` in `src/net/session.js`: true once, then removes the key.
  - `loadingAfter(loading, skipMinimum)` in `src/game/loading.js`: `{ ...loading, minSec: 0 }` when skipping, else `loading` itself.
  - `showTitleScreen(root, { ..., language: { current, onPick } | null })`: the pill top right beside the sound pill, removed with the title. No pill in the dive, on a card or in the first run.
  - `main.js` and `team.js` set `document.documentElement.lang = language` at boot.

- [ ] **Step 1: Write the tests**

- `tests/ui/language-pill.test.js`: `names the current language`; `lists the three languages in config order, the current one marked`; `picking another language calls onPick once with its code`; `picking the current one only closes the list`; `Escape closes the list and does not reach window`.
- `tests/ui/language-switch.test.js`: `stores the choice, flags the reload and drops lang from the address` (from `/?lang=es&debug#x`, `replace` gets `'/?debug#x'`); `still reloads when storage refuses`; `leaves the other sessionStorage keys alone` (a pending invite code survives).
- `tests/net/session.test.js`: `takeReloadFlag answers true once`.
- `tests/game/loading.test.js`: `loadingAfter skips the minimum only after a language change`.
- `tests/ui/title-screen.test.js`: `shows the language pill when given one and passes the pick on`; `shows no pill without the option`.
- `tests/pages/team-page.test.js`: `the header holds the language pill`.

- [ ] **Step 2: Run them and see them fail**

Run: `pnpm test tests/ui tests/net tests/game/loading.test.js tests/pages`

- [ ] **Step 3: Implement the pill, the switch, the flag, the title and team page mounts, `main.js`**

`main.js` passes `loadingAfter(config.loading, takeReloadFlag(sessionStorage, config.languages.reloadKey))` to `driveLoadingScreen`. `game.js` passes `language: { current: language, onPick: (code) => switchLanguage(code, { ... }) }` to `showTitleScreen`.

- [ ] **Step 4: Run everything**

Run: `pnpm test && pnpm build`
Expected: all pass.

- [ ] **Step 5: Browser check (controller, port 3005)**

On the title: the pill beside the sound pill; Español reloads in about a second (no 5 s bar), the title, the Bridge console, How to play and a dive's HUD in Spanish; Português the same; back to English; `?lang=es` in the address forces Spanish for that load and a pick from the pill then sticks after a plain reload. The team page pill. Screenshots in the ledger.

- [ ] **Step 6: Update the map's Language row (the pill, the reload) and commit**

```bash
git add src tests docs/system-map.md
git commit -m "Language pill on the title and the team page; a change reloads in a second"
```

### Task 6: The first-run rules, the shell and step 1

**Files:**
- Create: `src/game/first-run.js`, `src/ui/first-run.js`, `src/ui/first-run-welcome.js`, `tests/game/first-run.test.js`, `tests/ui/first-run.test.js`, `tests/ui/first-run-welcome.test.js`
- Modify: `shared/config.js` (`net.storageKeys.firstRun: 'deep-harvest-first-run'`), `src/net/session.js`, `src/ui/copy.js` and the three dictionaries (`FIRST_RUN_COPY`), `src/styles.css`
- Test: `tests/net/session.test.js`

**Interfaces:**
- Consumes: `inviteState` (`src/game/invite.js`), `teamDisplayName`, `teamNameKey` (`shared/team-rules.js`), `teamTile` (`src/ui/team-icons.js`), `LANGUAGE_COPY` (Task 5).
- Produces in `src/game/first-run.js` (pure):
  - `FIRST_RUN_STEPS = { welcome: 1, you: 2, team: 3, howto: 4, total: 4 }`.
  - `firstRunStart({ mode, hasTeam, marked, heldPlayer }): 'title' | 'welcome' | 'team'`: `offline` gives `title`; `in` with a team `title`; `in` without `team`; `out` with `marked` or `heldPlayer` `title`; else `welcome`.
  - `afterAccount({ hasTeam, invite }): 'title' | 'invite-card' | 'join' | 'team'`, where `invite` is an `inviteState` answer worked out with the fresh account, or null: with a team, `invite-card` when there is an invite, else `title`; without, `join` for `join`, else `team`.
  - `teamNote(invite): 'full' | 'unknown' | null`.
  - `afterTeam({ marked }): 'howto' | 'title'`.
  - `accountTab({ marked, heldPlayer }): 'login' | 'register'`.
  - `howToPlayFirst({ marked }): boolean` (true when not marked).
  - `orderTeams(rows): rows` (P14).
- Produces in `src/net/session.js`: `loadFirstRunMark(storage, key): boolean`, `saveFirstRunMark(storage, key)`.
- Produces in `src/ui/first-run.js`:
  - `createFirstRunShell(root, { doc }) => { show({ step, node, focus, labelledBy, onEscape, done = [] }), close() }`: one full-screen layer over the live tank (no menu, console, board or news); `show` replaces the content, renders the progress line for `step` (steps in `done` drawn as done, P13), labels the dialog by `labelledBy`, focuses `focus`; one `keydown` listener sends Escape to the current `onEscape` (or ignores it when null) and always stops it from reaching `window`; `close` removes the layer and the listener.
  - `progressLine(step, total, { done, doc })`: four dots and the text `FIRST_RUN_COPY.progress(step, total)`, with `aria-label` `FIRST_RUN_COPY.progressLabel(step, total)`. Task 8 reuses it on step 4.
- Produces in `src/ui/first-run-welcome.js`: `showWelcome(shell, { current, languages, invited = null, config, doc }) => Promise<{ action: 'start' } | { action: 'login' } | { action: 'language', code }>`. `invited` is the invite preview's team (tile and name) or null.

Copy, exactly (English; `FIRST_RUN_COPY`):
- `progress: (step, total) => '<step> of <total>'`, `progressLabel: (step, total) => 'Step <step> of <total>'`
- `welcome.goal: 'Steer a small sub, find 5 hidden pieces and watch what GDM achieved in 2026. It takes about 10 minutes.'`
- `welcome.invited: (team) => '<display name> invited you to their team.'`
- `welcome.language: 'Choose your language'`, `welcome.start: 'Start'`, `welcome.already: 'I already have a player:'`, `welcome.logIn: 'Log in'`

Back and Escape (P12), the table every step task follows:

| Step | Back | Escape |
| --- | --- | --- |
| 1 Welcome | none | ignored |
| 2 You | to step 1, name and email kept | as Back |
| 3 Team | to the title menu | as Back |
| 4 How it works | to the title menu, no mark | as Back |

- [ ] **Step 1: Write the rule and storage tests**

`tests/game/first-run.test.js`:
- `firstRunStart never shows the first run to a logged-in player with a team`: `mode: 'in', hasTeam: true` gives `title` for all four combinations of `marked` and `heldPlayer`.
- `the session decides before the mark`: `in` without a team gives `team` with `marked: true`; `out` with `marked: false, heldPlayer: false` gives `welcome`.
- `the server out of reach gives the title`: `offline` gives `title` for every combination.
- `a browser that held a player or finished the first run gets the title`.
- `afterAccount` table: team and no invite `title`; team and `in-team` or `member` `invite-card`; no team and `join` `join`; no team and `full`, `unknown` or null `team`.
- `teamNote` maps `full` and `unknown` and gives null otherwise; `afterTeam` gives `howto` unmarked, `title` marked; `accountTab` gives `register` only with neither mark nor held player; `howToPlayFirst`.
- `orderTeams puts teams with room first, the fullest first, then by name`: rows A (3 members), B (16), C (7, full), D (16, name before B) give D, B, A, C.

`tests/net/session.test.js`: `the first-run mark is false until saved, then true`; `a storage that throws reads as no mark`.

- [ ] **Step 2: Run them and see them fail**

Run: `pnpm test tests/game/first-run.test.js tests/net/session.test.js`

- [ ] **Step 3: Implement `src/game/first-run.js`, the mark helpers and the config key**

- [ ] **Step 4: Write the shell and Welcome tests**

`tests/ui/first-run.test.js`: `shows 2 of 4 with its label and draws earlier steps as done`; `draws a skipped step as done` (`done: [3]` on step 4); `show replaces the content and focuses the given control`; `Escape goes to the step's handler and never reaches window`; `Escape with no handler does nothing and still stops at the shell`; `close removes the layer and its listener`.
`tests/ui/first-run-welcome.test.js`: `shows the goal, the language question and the three names in config order, the current one pressed`; `Start is focused and resolves start`; `another language resolves language with its code`; `the current language resolves nothing`; `Log in resolves login`; `with an invite, names the team with its tile above the goal`; `Escape is ignored`.

- [ ] **Step 5: Implement the shell, the Welcome step, the copy in three dictionaries and the styles**

The layer reuses the existing card tokens; the step body is built with room for text 25 percent longer than English (no fixed widths on text).

- [ ] **Step 6: Run everything**

Run: `pnpm test && pnpm build`
Expected: all pass. The first run is not wired yet; Task 8 shows it in the browser.

- [ ] **Step 7: Commit**

```bash
git add shared/config.js src tests
git commit -m "First-run rules, the step shell and the Welcome step"
```

### Task 7: Steps 2 and 3 on parts shared with the cards

**Files:**
- Create: `src/ui/account-form.js`, `src/ui/team-list.js`, `src/ui/first-run-you.js`, `src/ui/first-run-team.js`, `tests/ui/account-form.test.js`, `tests/ui/team-list.test.js`, `tests/ui/first-run-you.test.js`, `tests/ui/first-run-team.test.js`
- Modify: `src/ui/account-screen.js` (wraps the form), `src/ui/team-picker.js` (wraps the list), `src/ui/copy.js` and the three dictionaries, `src/styles.css`
- Test: `tests/ui/account-screen.test.js`, `tests/ui/team-picker.test.js`

**Interfaces:**
- Consumes: Task 6's shell, `orderTeams`, `teamNote`, `FIRST_RUN_STEPS`; `showTeamCreate`; `INVITE_COPY.members`, `INVITE_COPY.full`, `INVITE_COPY.unknown`.
- Produces:
  - `createAccountForm({ api, config, supportEmail = null, view = 'register', loginOnly = false, onDone, doc }) => { element, setView(view, { email } = {}), values(), restore({ name, local }), focus() }`: the fields, hints, errors, submit and the forgot line, with today's checks and server codes; register view in the order name, work email, password; `onDone({ player })` after a 200 or 201. A 409 `email-taken` calls `setView('login', { email })` and shows `ACCOUNT_COPY.emailTaken` (P17). `values()` gives `{ name, local }`, never the password.
  - `showAccountScreen` keeps its signature and its default `tab = 'login'` (Task 9 passes the tab); its tabs, Back and Escape wrap the form.
  - `createTeamList({ api, teams, maxMembers, finished = true, order = 'name', note = '', onJoined, onCreate, doc }) => { element, load(note), focus() }`: today's rows, search, status, retry, full handling and join; `finished: false` drops the Finished column; `order: 'room-first'` sorts with `orderTeams`; `onJoined({ team })`, `onCreate()`.
  - `showTeamPicker` keeps its signature and look on the list.
  - `showYou(shell, { api, config, supportEmail, view = 'register', draft = null, doc }) => Promise<{ player } | { back: true, draft }>`: step 2 in the shell; heading `ACCOUNT_COPY.title`; the line `FIRST_RUN_COPY.you.already` with its `FIRST_RUN_COPY.you.logIn` link switches to the login view; Back and Escape resolve `{ back: true, draft: values() }`.
  - `showTeamStep(shell, { api, teams, maxMembers, note = null, done = [], doc }) => Promise<{ team } | { back: true }>`: step 3; the list with `finished: false, order: 'room-first'`; the members cell reads `INVITE_COPY.members(n, max)`; `note` (`'full'` or `'unknown'`) shows the invite card's line above the list; Create a new team opens `showTeamCreate` over the step and its team resolves the step; Back and Escape resolve `{ back: true }`.

Copy, exactly (English):
- `ACCOUNT_COPY.nameLabel: 'Your name'`, `ACCOUNT_COPY.continue: 'Create my player'`, `ACCOUNT_COPY.emailTaken: 'That email already has a player. Type its password to log in.'`
- `accountNameHint = (max) => 'This is how the scoreboard shows you.'`
- `accountPasswordHint = (min, max) => 'Make up a new one just for this game. <min> characters or more.'`
- `FIRST_RUN_COPY.you = { already: 'Already played?', logIn: 'Log in' }`
- `FIRST_RUN_COPY.team = { title: 'Join your team', lede: "Your best dive adds to your team's total.", search: 'Search for your team...', notHere: 'Your team is not here?', create: '+ Create a new team', later: 'You can change team later from the team page.', back: 'Back' }`

- [ ] **Step 1: Write the tests**

- `tests/ui/account-form.test.js`: `register view asks name, work email, password in that order with the plain labels and hints`; `submit says Create my player`; `a taken email moves to Log in with the email kept and says so`; `login view asks email and password and resolves the player`; `values never include the password`; `restore fills name and email`.
- `tests/ui/account-screen.test.js` (changed on purpose, P16): the register expectations read `Your name`, the new hints and `Create my player`, the name field first; the taken-email case expects the Log in tab selected with the email kept. The default tab stays Log in.
- `tests/ui/team-list.test.js`: `room-first order with no Finished column`; `the name order and the Finished column by default`; `a full team reloads the list with the filled line`; `Join calls onJoined with the team`.
- `tests/ui/team-picker.test.js`: unchanged and green.
- `tests/ui/first-run-you.test.js`: `shows 2 of 4 and focuses the name field`; `registers and resolves the player`; `Already played? Log in switches to the email and password and focuses the email`; `Back and Escape resolve back with the name and the email, not the password`; `a draft comes back on the fields`.
- `tests/ui/first-run-team.test.js`: `shows 3 of 4, the title, the lede, the later line`; `rows read "7 of 20 members" in room-first order`; `focuses the search box when shown, else the first Join`; `Join resolves the team`; `Create a new team opens the create card and its team resolves the step`; `the create card's Back returns to the list`; `a full or unknown invite shows its line`; `Back and Escape resolve back`.

- [ ] **Step 2: Run them and see them fail**

Run: `pnpm test tests/ui`

- [ ] **Step 3: Extract the form and the list, rebuild the card and the picker on them, write both steps, the copy and the styles**

- [ ] **Step 4: Run everything**

Run: `pnpm test && pnpm build`
Expected: all pass.

- [ ] **Step 5: Commit**

```bash
git add src tests
git commit -m "Steps You and Team on a form and a list shared with the cards; plain labels"
```

### Task 8: Step 4 and the first run in the game flow

**Files:**
- Modify: `src/ui/how-to-play.js`, `src/ui/copy.js` and the three dictionaries, `src/game/game.js`, `src/styles.css`, `docs/system-map.md`
- Test: `tests/ui/how-to-play.test.js`

**Interfaces:**
- Consumes: Tasks 5 to 7 (`switchLanguage`, the rules, the mark helpers, the shell, `showWelcome`, `showYou`, `showTeamStep`, `progressLine`); `inviteState`, `showInviteCard`, `titleView`, `opensOnLine`, `closedOnLine`, `preloadIntro`, `introThenRun`.
- Produces: `showHowToPlay(root, { state, player, team, config, progress = null, closedLine = null })` gains `state: 'first-run'`: the footer reads Back and `HOW_TO_PLAY.buttons.firstDive`, resolving `'dive'` or `'close'`; with `closedLine`, the line shows above the actions and the primary is `HOW_TO_PLAY.buttons.toMenu`, resolving `'menu'`; `progress: { step, total, done }` renders `progressLine`. Other states unchanged.

Copy, exactly (English): `HOW_TO_PLAY.buttons.firstDive: 'Start my first dive'`, `HOW_TO_PLAY.buttons.toMenu: 'Go to the menu'`, `FIRST_RUN_COPY.opens: (iso) => 'The tank opens on <formatDay>.'`, `FIRST_RUN_COPY.closed: (iso) => 'The tank closed on <formatDay>.'`.

Wiring in `game.js`:
- At creation: `bootMe = account.me` (the cached copy), `heldPlayer = Boolean(bootMe?.player)`, `marked = loadFirstRunMark(...)`, `markFirstRun()` writes it and sets `marked`. `refreshAccount` sets `heldPlayer = true` whenever it sees a player.
- `start()` calls `refreshAccount()` at once and keeps the promise; when the loading screen fades, `begin()`: a `bootMe` with a player and a team opens the title at once (P11); else it awaits that promise and follows `firstRunStart({ mode, hasTeam, marked, heldPlayer })`.
- `runFirstRun(path)` drives the steps with the shell, the flow staying in `title` (the attract camera) until step 4. With a pending invite on `welcome`, `api.invite(code)` gives the preview; only state `login` shows the invited line. After step 2's player: `refreshAccount()`, then `afterAccount`: `title` (a Log in that found a team: `markFirstRun()`); `invite-card` (the existing card, then the title); `join` (`api.joinByCode`; success skips step 3, `done: [3]`; a refusal goes to step 3 with `teamNote`); `team`. The invite code is cleared once used. On path `team` with a pending invite, the existing `runInvite` card comes first. After step 3: `afterTeam`. Step 4: close the shell, preload the intro (P25), send the flow to `howto`, `showHowToPlay` with `state: 'first-run'`, `progress`, and `closedLine` when `titleView(account).startEnabled` is false; `dive` marks and runs `introThenRun`; `menu` marks and opens the title; `close` opens the title unmarked. Step 1's `language` calls `switchLanguage` and stops.
- START DIVE: after `readyToDive`, How to play `first-dive` only when `howToPlayFirst({ marked })`; its Dive in marks; with the mark, straight to `introThenRun` (spec 2.3; decision 4). How to play from the menu is unchanged.

- [ ] **Step 1: Write the How to play tests**

In `tests/ui/how-to-play.test.js`: `first-run: Back and Start my first dive, focused, with 4 of 4`; `first-run with a skipped step draws step 3 done`; `first-run with the window closed: the line, then Back and Go to the menu, focused, resolving menu`; `first-run Escape resolves close and does not reach window`. The existing state tests stay as they are.

- [ ] **Step 2: Run them and see them fail**

Run: `pnpm test tests/ui/how-to-play.test.js`

- [ ] **Step 3: Implement the How to play state, the copy, and the wiring in `game.js`**

- [ ] **Step 4: Run everything**

Run: `pnpm test && pnpm build`
Expected: all pass.

- [ ] **Step 5: Browser check (controller, port 3005)**

Fresh private windows unless noted:
a. A plain link: loading, step 1 (`1 of 4`, the browser's language pressed), step 2 registers `firstrun.alpha`, step 3 joins a team, step 4 names it, Start my first dive, the intro, the dive; the next START DIVE goes straight to the intro.
b. A reload on step 2 comes back to step 1; Back on step 2 keeps the name and the email.
c. As `firstrun.alpha` with `localStorage` cleared (cookie kept): the title, never step 1.
d. A player who left the team from the team page: step 3, then the menu (the browser is marked).
e. The database stopped (`docker stop` of the local Postgres container): the title, offline line, Start plays a practice dive; started again afterwards.
f. The window closed from the admin Settings tab (as the owner account): step 4 shows the opens line and Go to the menu; reopened afterwards.
g. `?join=<code>` of a team with room: step 1 names it; Español on step 1 reloads into step 1 still naming it; step 2; step 3 skipped (`4 of 4` with 3 done).
h. `?join=<code>` as a logged-in player in another team: the invite card's line, the team kept, no first run.
Escape and Back on each step as the table in Task 6; focus visible on each mount. Screenshots of the four steps in English in the ledger.

- [ ] **Step 6: Update the map (the Screens row: the first run, its four steps, the rule, the mark) and commit**

```bash
git add src tests docs/system-map.md
git commit -m "The guided first run: four steps before the first dive, the menu for everyone else"
```

### Task 9: The fixes of 2.3 on the screens that stay

**Files:**
- Modify: `src/game/game.js` (`readyToDive`, `runInvite`, `openTitle`)

**Interfaces:**
- Consumes: Task 6's `accountTab`, `howToPlayFirst`; Task 8's `marked`, `heldPlayer`, `markFirstRun`.
- Produces: every Account card opened without an explicit tab (`readyToDive`, the invite card's Log in or register) opens on `accountTab({ marked, heldPlayer })`; the Bridge console's Log in and Register and How to play's Log in keep their own tab. `runInvite` returns `'joined'` when a join followed an Account card it opened, else nothing: after that Account card, state `join` joins at once with no second card (spec 2.3). `openTitle` treats `'joined'` like START DIVE: How to play `first-dive` when `howToPlayFirst`, then the intro and the dive (P19, decision 6).

- [ ] **Step 1: Implement the three changes in `game.js`**

The rules they call are tested in Task 6; `game.js` has no unit tests.

- [ ] **Step 2: Run everything**

Run: `pnpm test && pnpm build`
Expected: all pass.

- [ ] **Step 3: Browser check (controller, port 3005)**

A marked browser, logged out: START DIVE opens the Account card on Log in. A private window after an offline first visit (database stopped at load, started again): START DIVE opens it on Register. A marked browser, logged out, `?join=<code>`: the invite card, Log in or register, the account, then How to play or the intro at once, no second invite card. A logged-in player without a team opening the link from the title path: Join keeps the title.

- [ ] **Step 4: Commit**

```bash
git add src/game/game.js
git commit -m "Account card on the right tab; an invite joins right after the account"
```

### Task 10: The layout pass in three languages

**Files:**
- Modify: the three dictionaries (shorter wording first), `src/styles.css` (only where wording cannot solve it), `tests/ui/dictionaries.test.js` (tighten a budget that proved too loose)

**Interfaces:**
- Consumes: everything above. No new interface.

- [ ] **Step 1: Controller capture**

On port 3005 with `?lang=en`, `?lang=es`, `?lang=pt-BR`, at 1366 by 768 and 1440 by 900: the four first-run steps (and the invite variant of step 1), the title (menu bar, Bridge console in each state, the pill, the docked board), the Account card, Pick a team, Create a team, the invite card, How to play from the menu, the HUD hint and a crew radio note, the quiz card, the video player's status lines, the Pause and Stop cards, the End card, the Leaderboard, the News drawer, the team page. List every overflow, wrap, clipped label or second line where English has one, with the key and the screenshot.

- [ ] **Step 2: Implementer fixes from that list**

Shorter wording in the dictionary first; CSS only for a spot no wording fixes, without changing English's look. Tighten the matching budget so the tests guard it.

- [ ] **Step 3: Run everything**

Run: `pnpm test && pnpm build`
Expected: all pass.

- [ ] **Step 4: Controller re-check of every listed spot in both sizes, then commit**

```bash
git add src tests
git commit -m "Layout pass: Spanish and Portuguese fit at 1366 by 768 and 1440 by 900"
```

### Task 11: Docs, the whole-branch review and Enrique's play

**Files:**
- Modify: `docs/system-map.md` (one last read against the code), `README.md` (languages, the first run, `?lang=`), `CLAUDE.md` (the copy rule now reads: every user-facing string goes through the dictionaries behind `src/ui/copy.js`; the UI speaks English, Spanish and Portuguese (Brazil))

- [ ] **Step 1: Update the docs**

- [ ] **Step 2: Whole-branch review (opus) against this plan and the spec, and its fix wave**

The review reads the Review Focus first.

- [ ] **Step 3: Full suite, build, function count**

Run: `pnpm test && pnpm build && find api -name '*.js' -not -path 'api/_lib/*' | wc -l && git diff 346b25b --stat -- api db`
Expected: all pass, build green, `10`, no change under `api` or `db`.

- [ ] **Step 4: Commit**

```bash
git add docs README.md CLAUDE.md
git commit -m "Docs: the first run and three languages"
```

- [ ] **Step 5: Stop O1, Enrique plays it locally**

On `http://localhost:3005`: a private window from a plain link through the four steps to the first dive; the same in Español and Português; an invite link as a guest; a returning player straight to the menu; the language pill. Open for him at the stop: the rulings O1 to O11 of the spec and P1 to P25 here, the Spanish wording (he reads it), the Marco joke in two languages (P21), and a native reader for the Portuguese before any deploy (decision 10). His changes become tasks 11b, 11c and so on before anything merges.

- [ ] **Step 6: Merge on his word only**

Merge `onboarding` into `plan-2` when Enrique says so. Pushing and deploying are separate decisions of his, outside this plan.
