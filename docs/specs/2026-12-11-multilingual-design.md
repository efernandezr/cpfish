# Deep Harvest in more than one language

Status: design proposal for Enrique's review, 2026-12-11. No code written. Based on `plan-2` at
6359a18. Every language choice below is an assumption until Enrique confirms it with real
headcounts.

## Why

The game is live for Syngenta's Global Digital Marketing colleagues worldwide and every screen is
in English. Colleagues in Brazil, Spanish-speaking Latin America, France, Germany and China read
English at work, but a playful game lands better in a player's own language, and part of the score
depends on reading (the quiz, the crew radio's tips, How to play).

## Goals

- A player picks a language once and every screen of the game speaks it: title, Account card,
  team screens, How to play, HUD, crew radio, video player, End card, leaderboard, team page.
- English stays the fallback: a missing translation shows the English line, never a blank or a key.
- Adding a language is adding one dictionary file and one line of config. No screen code changes.
- The 27 files that read copy today keep working with no edit to their imports.
- The project rule holds in every language: no em dash and no en dash in any string.

## Non-goals

- Right-to-left languages (Arabic, Hebrew). The stylesheet places things with physical `left` and
  `right` in 96 fixed-pixel declarations; mirroring it is its own project.
- Translating what players write: display names, team names and nicknames.
- Translating brand and proper names: Deep Harvest, GDM, Syngenta, Insyders, Lynx Marketing,
  Lighthouses, VIRESTINA, Authence, the five zone team names.
- Dubbing the videos.
- The admin page and the organizers' CSV. They stay English (organizers only, 124 of the copy
  entries).
- Switching language in the middle of a dive.

## Anti-goals (a failure even if it works)

- A screen that mixes two languages because one caller glued English words around a translated
  one.
- A translated label that pushes the menu bar, the Bridge console or the HUD out of the laptop
  screen at 1366 by 768.
- Machine translation shipped without a native reader, so the jokes turn stiff or rude.
- Chinese text drawn with Japanese letter shapes because the page never says which language it is.

## Inventory (what holds text today)

Counted on 6359a18 with a script that walks `src/ui/copy.js` and with `grep` over the tree.

### The copy block: `src/ui/copy.js`

| Measure | Count |
| --- | --- |
| Lines | 842 |
| Exports | 110 (40 constants, 70 functions) |
| Plain strings (leaves of the constants) | 430, about 8,200 characters, roughly 1,500 words |
| Functions that build a string | 92 (70 exported, 22 inside objects such as `BRIDGE` and `VIDEO_COPY`) |
| Entries in all | 522, of which 124 serve only the admin page |
| Files that import it | 27 (21 in `src/ui`, `src/pages/team-page.js`, `src/pages/admin-page.js`, `src/scene/landmarks.js`, `src/scene/zone-field-school.js`, `src/game/game.js`, `src/main.js`) |

The 430 include symbols and key caps (`>`, the arrow keys, `Space`, `Esc`), so the text a
translator sees is a little under that.

What the 92 functions do:

- Numbers: `formatScore` (line 134) is `toLocaleString('en-US')` and 17 lines call it (`+1,000 at
  the end`, `TOTAL 25,600`, `rank 4, total 25,600`).
- Dates: 5 places fix `'en-GB'` (`formatDay` line 608, `windowBarTag` 615, `newsDate` 647,
  `diveTime` 699 and 700).
- Time: `VIDEO_COPY.timeLeft` (line 151) builds `m:ss left` by hand.
- Plurals: 11 places. A helper `plural(count, one, many)` (line 186) used 7 times (the End card's
  cells, `climbText`) and 4 hand-made `s` endings (`pickCount` 394, `liveLine` 633, `teamsCount`
  829, `playersCount` 830).
- Interpolation and word order: ranks, team names, limits (`${min} to ${max} characters`), share
  texts (`shareDiveText` line 593, `inviteText` 601), the team rank line (575). 19 lines join
  parts with ` · `.
- Upper case made in code: 5 `toUpperCase()` calls for the Bridge console and the menu tag.

### Text outside copy.js

The rule "all strings live in copy.js" holds well. What is left:

| Area | Count | Where |
| --- | --- | --- |
| `index.html` | 4 strings: the page title, `Loading`, two logo alt texts, plus `lang="en"` | lines 2, 7, 123, 129, 130. A test keeps them equal to copy.js |
| `admin.html`, `team.html` | 1 title each, `lang="en"` | line 7 of each |
| `src/ui/*.js` | 0 sentences. 6 places glue two copy values with `': '` or a space | `dive-radio.js:83`, `end-card.js:226`, `team-page.js:101` and `:260`, `admin-page.js:78` and `:632` |
| `src/ui/debug-overlay.js` | 1 line (`fps · calls · tris`), only with `?debug` | line 11 |
| `src/game/*.js` | 0 | only two developer error messages |
| CSS `content:` | 3 rules, symbols only (a middle dot, a check mark) | `styles.css:1027`, `2257`, `2362` |
| `shared/config.js` | 5 zone team names | lines 712 to 716, shown on the banners, the video label and the piece toast |
| Functions in `api/` | 0 sentences. Every refusal is a code (`in-team`, `full`, `name-taken`, `auth`); the screens turn the code into a copy line | `api/_lib/http.js`, the callers in `src/ui` |
| Organizers' CSV | 15 column names, `yes` and `no` | `api/_lib/report.js` |
| Emails | none. The game sends no email; "Email the organizer" is a `mailto:` link | `account-screen.js:67` |

### Text drawn into the 3D tank (canvas textures)

Five code sites draw text with `fillText`, making about 9 textures:

| Texture | Text | Source | Translate? |
| --- | --- | --- | --- |
| Five zone banners | the team names | `zone-banners.js:52`, names from config | No, proper names |
| The sub's hull | `GDM` | `sub-parts.js:519`, a literal | No |
| Quiz balloons | `?` | `quiz-balloons.js:176`, a literal | No |
| Projector screen, title card | `GDM Crazy 2026` | `projector.js:103`, from copy.js | No, a campaign name |
| Projector screen, missing image card | `Highlight 7` | same, from copy.js | Yes |
| Chalkboard (Christmas only) | `Merry Christmas` | `zone-field-school.js:53`, from copy.js | Yes |

The season greeting ("Season's Greetings from GDM") is HTML on the title screen, so it comes with
the dictionary. The Insyders neon sign, the glass stickers and the sub's team sticker are images,
with no text drawn by code.

### Text baked into images and videos

- `public/brand/game/logo.png` paints the name and the tagline "DIVE INTO THE GDM YEAR".
  `banner.jpg` and `banner-square.jpg` (the loading screen) contain the same logo.
- `how-to-play-2.jpg` (the mission card art) has no words. `how-to-play-3.jpg` not opened.
- 11 stickers in `public/brand/stickers/` (logos) and 20 highlight photos in `public/highlights/`:
  not opened one by one. Any words in them stay as they are.
- Videos: three real team videos (188 s, 130 s, 119 s, about 7 minutes in all), two placeholders
  waiting for theirs, and the 10.4 s intro. I did not watch them; the brief says the speech is
  English. The player (`src/ui/video-modal.js`) has no subtitle track today.

### Text the database holds

- Quiz (`db/migrations/004_quiz.sql`): `questions.body` and four `options`, one language. 40
  questions are live in production; the Syngenta copy has its own database. Limits: 160
  characters a question, 60 an answer. The quiz can pay up to 4,000 points a dive (40 questions at
  100) against 5,000 for the five videos.
- News (`news.body`, migration 002): one text of up to 280 characters.
- Team names, nicknames and player names: written by people, stored as typed. `shared/names.js`
  already normalizes to Unicode NFC and counts characters, so accented and Chinese names work.
- `players` has no language column.

### Layout that longer text can break

`src/styles.css` (3,648 lines) has 96 fixed-pixel sizes or positions, 11 `white-space: nowrap`
rules, 15 `letter-spacing` rules, 5 `text-transform: uppercase` rules, and media queries at 11
widths and 2 heights. Screens were checked at 1440 by 900 and 1366 by 768 in English only. The
tight spots:

- The title menu bar (four labels on one row, "labels never wrap" since Plan 4i).
- The Bridge console (short upper-case lines in a fixed box).
- The HUD's controls hint, one line at the bottom center (73 characters in English).
- The crew radio: a test caps each note at 80 characters for two lines.
- The video player's three status lines beside the progress bar.
- The End card's cells and buttons, How to play's two columns with no scroll at 1366 by 768.
- The zone banners squeeze text into a fixed canvas width.

### Tests that assert English

156 test files, 1,428 tests. 25 files import copy.js. A `grep` estimate finds about 188 assertion
lines with English sentences in 31 files (166 in `tests/ui`, 10 in `tests/pages`, 7 in
`tests/scene`, 3 in `tests/api`, 2 in `tests/shared`). `tests/ui/copy.test.js` (428 lines, 37
tests) holds the dash sweep and the `index.html` match.

### Fonts

No font file ships with the game and there is no `@font-face`. Two system stacks in
`styles.css`: `--font-screen` (Arial, Helvetica, sans-serif; 10 rules) and `--font-hud`
(ui-monospace, SF Mono, Menlo, Consolas, monospace; 25 rules). The canvas textures use Arial
bold, the same monospace stack, and for the chalkboard "Bradley Hand", "Segoe Script", cursive.

- Accented Latin and Cyrillic: covered by Arial, Consolas, Menlo and SF Mono.
- Chinese: none of these fonts has the characters. The browser falls back to the system's Chinese
  font (Microsoft YaHei on Windows, PingFang SC on a Mac). It works, with two side effects: the
  monospace HUD look turns into a proportional sans for Chinese, and the chalkboard's handwriting
  turns into plain text.
- Cost of shipping a Chinese font: a full Noto Sans SC file is several megabytes per weight (my
  estimate, not measured). A subset holding only the characters of our dictionary would be
  roughly 100 to 300 KB, but names typed by players would fall outside it. Recommended: ship no
  font and rely on the system's.

## Approaches considered

1. Dictionaries behind today's copy.js (recommended). One small language block picks the
   language and serves strings; copy.js keeps its 110 exports and builds them from the active
   dictionary. Callers do not change. A language change reloads the page.
2. A library (i18next, FormatJS). Brings live switching, a plural format and tooling. The game
   has about 520 entries, three runtime dependencies (`three`, `pg`, `@vercel/functions`) and the
   browser's own `Intl` already does plurals, numbers and dates. The library would not earn its
   place.
3. One copy.js per language, each a full copy of today's file with its functions. No engine at
   all, but translators would edit JavaScript, a missing function crashes a screen, and a
   spreadsheet round trip is impossible.

## Proposal

### 1. Languages (assumptions to confirm with headcounts)

Corporate language is English. Headquarters are in Basel; the biggest regions named for GDM are
Brazil, the United States, Spanish-speaking Latin America, Europe, India and China; Syngenta
Group's owner is Chinese.

| Language | Code | Why | What it adds |
| --- | --- | --- | --- |
| English | `en` | Source and fallback | Nothing |
| Spanish (neutral Latin American) | `es` | Latin America and Spain; Enrique can review it himself | Text about 20 to 25 percent longer |
| Portuguese (Brazil) | `pt-BR` | The largest single market team | About the same as Spanish |
| French | `fr` | France, part of Switzerland, French-speaking Africa | 20 to 30 percent longer; AZERTY keyboards (risk 9) |
| German | `de` | Basel and the German-speaking countries | About 30 percent longer, long single words |
| Simplified Chinese | `zh-Hans` | China and the Group | Font fallback, line breaking, the HUD's look, access from China (risk 4) |

- First set, recommended: all six.
- Fallback set if time is short: English, Spanish, Portuguese (Brazil). All Latin script, no font
  work, the two regions where a game in English loses the most players, and one of the two can be
  reviewed in the house.
- Not proposed: Hindi (colleagues in India work in English), Italian, Russian, Japanese, Korean.
  Any of them is one dictionary later; Russian needs no font work, Japanese and Korean need the
  same care as Chinese.

### 2. The mechanism

Blocks and contracts first (L1):

```
 Language block                 Copy block                  Screens, pages, 3D tank
┌──────────────────────┐      ┌────────────────────┐      ┌──────────────────────────┐
│ picks the language   │ t()  │ src/ui/copy.js     │ same │ 27 files, no change to   │
│ holds dictionaries   │ ───> │ same 110 exports,  │ ───> │ their imports            │
│ formats numbers,     │      │ built from t()     │ API  │                          │
│ dates, plurals       │      └────────────────────┘      └──────────────────────────┘
└──────────────────────┘
   ^ URL, browser storage, browser language (later: the account)
```

Contract between the two: `t(key, params)` takes a key and named values and returns a finished
string in the active language, or the English one when the key is missing there.

How it works (L2):

- `src/ui/lang/en.js`, `es.js`, `pt-BR.js` and so on: one flat object each, key to string.
  Keys follow today's names (`title.start`, `video.reward`, `bridge.comms.gap`). Values are plain
  text with named slots: `'+{points} at the end'`.
- Plural entries hold the forms the language needs: `{ one: '{count} video watched', other:
  '{count} videos watched' }`. `Intl.PluralRules(language).select(count)` picks the form. Chinese
  has one form, French treats 0 as singular, and the dictionary carries that with no code.
- Numbers go through `Intl.NumberFormat(language, { useGrouping: 'always' })`. Dates go through
  `Intl.DateTimeFormat(language, ...)`. The `'always'` matters: Spanish otherwise prints 1000
  with no separator and 10.000 with one.
- Upper case uses `toLocaleUpperCase(language)`.
- The active language is decided once, when the page loads, by a pure rule module
  (`src/game/language.js`, unit tested). The dictionaries are bundled together: about 10 to 15 KB
  each before compression, nothing next to the videos.
- `src/ui/copy.js` stays the one door. `TITLE_COPY.start` becomes `t('title.start')`,
  `piecesFoundLabel(count, total)` becomes `t('hud.piecesFound', { count, total })`. Names and
  shapes of the 110 exports do not change, so no caller changes. The six places that glue values
  together in a caller move into a dictionary entry each, so a translator controls word order and
  punctuation.
- In the tests (Node, no browser) the rule finds nothing and answers English, so the 188 English
  assertions keep passing untouched.
- `config.languages` in `shared/config.js` lists the supported codes, the fallback and the
  storage key.

New tests:

- Every language has exactly the keys English has (no missing, no extra, no misspelled key).
- Every translation uses the same slots as its English line.
- No string in any dictionary holds an em dash or an en dash.
- Every plural entry has the forms `Intl.PluralRules` lists for that language.
- Length budgets for the tight spots: a small table of key to maximum characters (crew radio 80,
  menu labels, Bridge lines), wide Chinese characters counted as two.
- The pick rule: URL beats storage beats browser language beats English; `pt-PT` maps to
  `pt-BR`, `es-MX` to `es`, `zh-CN` to `zh-Hans`, unknown to `en`.

### 3. Choosing the language

- First visit: the first entry of `navigator.languages` that maps to a supported language, else
  English.
- A picker on the title screen, beside the sound pill: the language's own name ("Español",
  "中文"), never a flag. The same picker on the Account card (a new player may need it to
  register) and on the team page. Not on the Pause card: a change reloads the page and would end
  the dive.
- The choice is stored in `localStorage` under one key. `?lang=es` in the address forces a
  language for one load, which gives reviewers and screenshots a direct link.
- A change reloads the page. Copy values are read when modules load and the 3D textures are
  drawn at boot, so a reload is the cheap, safe way to change everything at once.
- On the account: later phase. A `players.lang` column (migration 007, one nullable column)
  written when a logged-in player picks, and read when a browser has no stored choice. It needs
  `pnpm db:migrate` on the Syngenta copy, so it is kept out of the first release.
- `<html lang>` is set to the active code by a few inline lines in `index.html`, before the bundle
  runs, and the same lines set the loading screen's one word. `lang` is what makes the browser
  choose Chinese letter shapes over Japanese ones, hyphenate German and read aloud correctly.
  `dir="ltr"` is written out for every language in this set.

### 4. The 3D tank and baked images

- Translate: the chalkboard's "Merry Christmas" and the projector's "Highlight n" card. Both
  already come from copy.js, so they follow the dictionary. For Chinese the chalkboard's font
  stack gains a brush font present on Windows and Mac (KaiTi, STKaiti).
- Leave: team names on the banners, `GDM` on the sub, `?` on the balloons, "GDM Crazy 2026",
  the Insyders sign, the stickers.
- The logo and the two banners keep their English tagline, as a brand lockup. The logo's alt
  text keeps the English words it paints. Painting the tagline per language would mean six logos
  and twelve banners, twice (Christmas and January). Not recommended.
- Redrawing textures: not needed, because a language change reloads the page and every texture
  is drawn once at boot from the active dictionary. If live switching were ever wanted, each text
  texture would need a `redraw(text)` and the scene a "language changed" signal. That is a medium
  task with nothing to show for it today.

### 5. Content the admin writes, and the videos

- News: English only, recommended. The organizer can write two languages by hand inside the 280
  characters when it matters. Cost: none.
- Quiz: English only in the first release, with one line on the quiz card in other languages
  ("Questions are in English"). Cost: small. Because the quiz is worth up to 4,000 points, a
  later phase adds translations: one `translations` column (JSON, per language: the question and
  its four answers) on `questions`, `me` delivering the player's language with English as the
  fallback per question, and a language switch on the admin's Questions tab. Answers are checked
  by position, so the server's check does not change. Cost: large (migration, function, admin
  page, tests) plus 40 questions times five languages to translate and fact-check, twice if the
  Syngenta copy holds different questions.
- Videos: subtitles as WebVTT files, one per video and language, loaded by a `<track>` in the
  existing player, on by default when the language is not English, with a CC button in the
  player's own controls. Cost: medium for the player, plus people time. A machine transcript of
  7 minutes is quick; each of the five teams should approve its own English text, then it is
  translated with the rest. English subtitles alone already help non-native listeners and muted
  laptops.

### 6. Translation workflow and quality

- `scripts/i18n-export.js` writes one CSV per language: key, a context note ("button on the menu
  bar, must stay one word"), the length budget, the English text, the current translation.
  `scripts/i18n-import.js` reads the reviewed CSV back into the dictionary file and runs the
  tests. The CSV opens in Excel (UTF-8 with a byte order mark, as the report already does).
- Draft by machine (Claude, with the context notes and a short tone guide), then one native
  colleague per language reads all of it in the running game through `?lang=`. About 1,200 words
  of player text: an hour or two each.
- Tone: the game jokes ("No sound (Boring)", "They are harmless. So is most of marketing.",
  "Tough life!"). The guide tells reviewers to rewrite a joke so it is funny, or drop it, and
  never translate it word for word. The joke naming a colleague needs that person's yes in every
  language.
- Terms kept in English everywhere: product and brand names, team names, GDM. A short glossary
  fixes the game's own words per language (dive, piece, Golden Egg, Challenge, captain).
- Informal address (tú, você, tu, du) is proposed for all four; the reviewers confirm.

### 7. Complications and risks

1. Text expansion. German and French run about 30 percent longer, Spanish and Portuguese about
   20 to 25. The menu bar, the Bridge console, the controls hint and the crew radio have no room
   to give. Mitigation: length budgets in the tests, shorter wording before any CSS change, then
   CSS only where wording cannot solve it.
2. Layouts were only ever checked at two sizes in one language. Each language needs a pass
   through every screen at 1366 by 768 and 1440 by 900: about 15 screens times 5 languages.
3. Chinese line breaking and look. Chinese breaks between any two characters, so `nowrap` rules
   overflow where a Latin line would have been short. `letter-spacing` and upper case, used for
   the console's style, do nothing or look wrong. The HUD loses its monospace character.
4. Access from mainland China. `*.vercel.app` addresses are reported as blocked or unreliable
   there. If that holds, Chinese has value only on the Syngenta copy or behind a custom domain.
   To check with a colleague in China before any Chinese work starts.
5. Fonts. No Chinese font on a locked-down laptop would show empty boxes. Windows and macOS ship
   one by default; to confirm on a real Syngenta laptop.
6. Test churn. Small if English stays the default in tests. Large if the copy exports were
   renamed, which this design avoids.
7. The Syngenta copy. Another person carries the repo by hand to GitLab. Dictionaries travel
   with the code. Migration 007 and the quiz translations need a database step there; both are
   kept out of the first release for that reason.
8. Timing. The event opened on 2026-12-07 and is running. The Christmas season goes off in
   January. A translation that lands after most colleagues have played changes little; the
   engine (phase 1) keeps its value for the next edition.
9. Keyboards. The game reads physical key positions (`event.code` in `src/game/input.js`), so
   the keys work everywhere, but the labels are wrong on a French AZERTY keyboard: the screen
   says W, A and M where those keys are printed Z, Q and a comma. This bug exists today and
   becomes visible the day the game speaks French. Fix: read the real labels with the browser's
   keyboard layout map (Chrome and Edge), or teach the arrows first.
10. Mixed-language moments that stay: videos, quiz, news, the logo's tagline, team names. They
    need one honest line in the right place, not silence.
11. Share and invite texts go out in the sender's language and may reach a colleague who reads
    another. The link works either way.
12. Number look. `+1,000` becomes `+1.000` in German, Spanish and Portuguese and `+1 000` in
    French. Correct, but a board shared between regions shows different separators in
    screenshots.
13. Product names and facts. The crew radio names a product and a launch. Product wording in
    other languages can be a regulatory matter; the names stay untouched and the reviewers flag
    any doubt.
14. Seasonal greeting. "Merry Christmas" on the chalkboard does not suit every country; the
    Chinese line may be a neutral season's greeting.
15. Drift. Every new feature now needs its strings in every language. The parity test fails a
    build that forgets; the English fallback keeps production safe when a translation is late.

### 8. Phased plan

| Phase | Content | Size | Shippable after it |
| --- | --- | --- | --- |
| 0 | Enrique's decisions: languages, reviewers, quiz and subtitles in or out | S | Nothing yet |
| 1 | Language block, English dictionary extracted from copy.js, copy.js rebuilt on `t()`, `Intl` for numbers, dates and plurals, the new tests, the system map | M | The same English game, proven by the existing 1,428 tests |
| 2 | Export and import scripts, Spanish and Portuguese (Brazil), the picker, `lang` on the three pages, the loading word, the "in English" notes, the layout pass | M | The game in three languages (the fallback set) |
| 3 | French and German, the long-text fixes, the AZERTY key labels | M | Five languages |
| 4 | Simplified Chinese: font stacks, line breaking, the console's style, the chalkboard font, the access check | M to L | Six languages |
| 5 | Content: subtitles in the player (M), the language on the account with migration 007 (S), quiz translations (L) | L | Videos and quiz in the player's language |

Phases 1 and 2 are days of building; the calendar is set by the reviewers.

### 9. Open questions for Enrique

1. Which languages, in which order? Are there headcounts per country for the GDM audience?
2. Is this for the current event (it closes when?) or the groundwork for the next edition?
3. Who is the native reviewer for each language?
4. Can colleagues in mainland China open `deep-harvest.vercel.app` today, or do they play on the
   Syngenta copy?
5. Quiz: English with a note, or translated (large)? Does the Syngenta copy hold the same 40
   questions?
6. Subtitles: wanted? Will each team approve the English text of its own video?
7. Should the logo's tagline stay English in every language?
8. Does the admin page stay English?
9. Is a page reload on a language change acceptable (title screen only)?
10. The joke that names a colleague: keep, and in every language?
11. Should the person who carries the repo to GitLab receive this as one release, or dictionaries
    first and the database steps later?

## Testing

- The new unit tests listed under the mechanism, beside the existing ones (all green in English).
- A screenshot pass per language and size (1366 by 768 and 1440 by 900) through every screen,
  run as a checker stop with notes for Enrique.
- Each reviewer plays one full dive in their language through `?lang=` on the local full stack
  or a link Enrique approves.
- `docs/system-map.md` gains the Language block in the same commit as phase 1.

## Calls made by Claude (for Enrique to check)

- No library; the browser's `Intl` does the hard parts.
- A language change reloads the page; no live redraw of screens or textures.
- The picker shows language names, not flags, and is absent during a dive.
- The first release stores the choice in the browser only, so it needs no migration.
- All dictionaries ship in the bundle; none is fetched on demand.
- Admin page, CSV and debug overlay stay English.
- Team names, brand names and the logo's tagline are not translated.
- News stays English; the quiz starts in English with a note and is translated in phase 5.
- No Chinese font is shipped.
- Spanish is one neutral Latin American variant, Portuguese is Brazilian, Chinese is Simplified.

## Could not determine

- Real headcounts per language and when the game closes.
- Whether the videos' speech is all English, and whether the intro has spoken words (not
  watched).
- Whether `how-to-play-3.jpg`, the 11 stickers or the 20 highlight photos contain words.
- The measured size of a Chinese font file, and whether Syngenta laptops have a Chinese system
  font.
- Whether the site opens from mainland China.
- What the Syngenta copy's database holds.

## Left to the builder

Key names, the file layout inside `src/ui/lang/`, the picker's look within the current styles,
the CSV column order, and the exact wording of every translated line (the reviewers' call).
