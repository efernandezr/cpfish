// The English dictionary: the fallback for every language, and the source for the other two.
// One flat object. A string may hold {slot} names; a plural entry is an object of
// Intl.PluralRules categories and takes {count}. Key names follow the export they feed
// (TITLE_COPY.start is title.start). No em dashes or en dashes.
export default {
  // The HUD's controls hint (bottom center since Plan 4f, between the Bridge console and the crew
  // radio): the short reminder; the How to play cards teach the full set.
  controlsLine: 'Arrows move · W/S rise and dive · Space fires · Esc pauses · H hides this',

  // The menu bar (Plan 4i): START DIVE behind the cursor glyph; START with the window tag when
  // the game is closed; Share's visible label, with its full action as the item's accessible name.
  'title.start': 'START DIVE',
  'title.startClosed': 'START',
  'title.howTo': 'How to play',
  'title.leaderboard': 'Leaderboard',
  'title.share': 'Share',
  'title.shareLabel': 'Share the game',
  'title.offline': 'Scoreboard offline. Start plays a practice dive; it is not ranked.',
  'title.comingSoon': 'coming soon',
  'title.menuLabel': 'Main menu',

  canvasLabel: 'Deep Harvest aquarium',

  // The loading screen (Task 15). index.html carries the words too, so they show before the
  // bundle runs; tests/ui/copy.test.js keeps the two in step.
  'loading.label': 'Loading',

  // The controls as keys: the label on the Pause card's keyboard picture and the label on
  // Steer the sub in How to play.
  'controlsKeys.move.label': 'Forward and back',
  'controlsKeys.move.howToLabel': 'Forward and back',
  'controlsKeys.turn.label': 'Turn (or A/D)',
  'controlsKeys.turn.howToLabel': 'Turn (or A and D)',
  'controlsKeys.climb.label': 'Rise and dive',
  'controlsKeys.climb.howToLabel': 'Rise and dive',
  'controlsKeys.look.howToKeys.0': 'Drag',
  'controlsKeys.look.label': 'Drag to look',
  'controlsKeys.look.howToLabel': 'Look around with the mouse',
  'controlsKeys.fire.label': 'Fire (hold)',
  'controlsKeys.fire.howToLabel': 'Fire (hold it down)',
  'controlsKeys.pause.label': 'Pause',
  'controlsKeys.pause.howToLabel': 'Pause',
  'controlsKeys.hint.label': 'Hide hint',
  'controlsKeys.hint.howToLabel': 'Hide hint',

  // What a screen reader reads for the keyboard picture.
  controlsFigureLabel:
    'Controls: Up and Down arrows forward and back, Left and Right arrows or A and D turn, W rise, S dive, Space fire, drag with the mouse to look, Esc pause, H hide the hint.',

  // How to play (revision 8a).
  'howToPlay.title': 'Your mission: discover our 2026',
  'howToPlay.mission.head': 'Find the videos. Watch them all.',
  'howToPlay.mission.text': 'Each of the 5 puzzle pieces hides a video on what GDM achieved in 2026. Watch each one to the end.',
  'howToPlay.mission.extrasLabel': 'Extra points:',
  'howToPlay.mission.extras.rings.name': 'Rings',
  'howToPlay.mission.extras.bugs.name': 'Bugs',
  'howToPlay.mission.extras.quiz.name': 'Challenges',
  'howToPlay.steerTitle': 'Steer the sub',
  'howToPlay.winTitle': 'How you win',
  'howToPlay.wins.videos.head': 'Watch all 5 videos',
  'howToPlay.wins.extras.head': 'Grab extra points',
  'howToPlay.wins.team.head': 'Bring your team',
  'howToPlay.needAccount': 'You need an account to get on the board.',
  // Between the team's display name and its functional name in the player line.
  'howToPlay.playerSeparator': ' · ',
  'howToPlay.buttons.back': 'Back',
  'howToPlay.buttons.dive': 'Dive in',
  'howToPlay.buttons.login': 'Log in',
  // The mission pill: '+1,000 each'.
  missionPoints: '{points} each',

  'pause.title': 'Paused',
  'pause.lines.0': 'The tank waits for you.',
  'pause.buttons.resume.label': 'Resume',
  'pause.buttons.restart.label': 'Restart',
  'pause.buttons.menu.label': 'Main menu',

  // Low-detail mode (Plan 4b spec 7).
  lowDetailToast: 'Low detail on for a smoother dive',
  'detailButton.low': 'Detail: Low',
  'detailButton.high': 'Detail: High',

  // The Pause card of a bonus dive (Plan 4c spec 5.4).
  'bonusPause.title': 'Paused',
  'bonusPause.lines.0': 'Bonus dive: your score is saved. Surface whenever you like.',
  'bonusPause.buttons.resume.label': 'Resume',
  'bonusPause.buttons.surface.label': 'Surface and save',
  'bonusPause.buttons.menu.label': 'Main menu',

  // The Stop confirmation.
  'confirmStopCard.title': 'Stop this dive?',
  'confirmStopCard.nothing': 'Nothing scored yet.',
  'confirmStopCard.saved': 'Your {points} points are saved to the board.',
  'confirmStopCard.practice': 'This is a practice dive: its points are not saved.',
  'confirmStopCard.buttons.back.label': 'Keep playing',
  'confirmStopCard.buttons.stop.label': 'Yes, stop the dive',

  teamVideoLabel: 'Team video: {title}',
  piecesFoundLabel: 'Pieces found: {count} of {total}',
  scoreLabel: 'Score: {score}',

  'video.play': 'Play',
  'video.pause': 'Pause',
  'video.mute': 'Mute',
  'video.unmute': 'Unmute',
  'video.volume': 'Volume',
  'video.close': 'Close',
  'video.retry': 'Try again',
  'video.loading': 'Loading...',
  'video.pressPlay': 'Press Play to start the video.',
  'video.keepWatching': 'Keep watching to the end to count this piece.',
  'video.failed': 'The video could not load.',
  'video.progress': 'Video progress',
  'video.timeLeft': '{minutes}:{seconds} left',
  'video.watched': 'Watched',
  'video.reward': '+{points} at the end',
  'video.found': '+{points} piece found',

  // The End card (Plan 4c).
  'end.badge': 'Dive complete',
  'end.title': 'All 5 pieces found!',
  'end.bonusTitle': 'Bonus dive done!',
  'end.newBest': 'New best',
  'end.keepHint': 'Keep diving: same tank, pests still score.',
  'end.bonusTag': 'Bonus dive',
  'end.buttons.keep': 'Keep diving',
  'end.buttons.again': 'Play again',
  'end.buttons.share': 'Share score',
  'end.buttons.leaderboard': 'Leaderboard',
  'end.buttons.menu': 'Main menu',
  'endCard.cells.videos': { one: '{count} video watched', other: '{count} videos watched' },
  'endCard.cells.eggs': { one: '{count} Golden Egg', other: '{count} Golden Eggs' },
  'endCard.cells.rings': { one: '{count} ring', other: '{count} rings' },
  'endCard.cells.ringsChained': { one: '{rings}, {count} chained', other: '{rings}, {count} chained' },
  'endCard.cells.quiz': { one: '{count} right answer', other: '{count} right answers' },
  'endCard.cells.pestHits': { one: '{count} pest hit', other: '{count} pests hit' },
  'endCard.cells.pestTouches': { one: '{count} pest touch', other: '{count} pest touches' },

  'gpu.title': 'Graphics acceleration is off',
  'gpu.intro': 'This game needs your browser to use the graphics chip. Turn it on, then reload this page.',
  'gpu.chrome': 'Chrome: open Settings, then System, turn on "Use graphics acceleration when available", then Relaunch.',
  'gpu.edge': 'Edge: open Settings, then System and performance, turn on "Use graphics acceleration when available", then Restart.',
  'gpu.softwareBanner':
    'Your browser is drawing without the graphics chip, so the game may run slowly. Turning on graphics acceleration in your browser settings fixes this.',
  'gpu.dismiss': 'OK',

  projectorPlaceholder: 'Highlight {number}',

  // Crew radio dive notes (Plan 2b): a text of at most 80 characters in English (two lines).
  'notes.bugs': 'Squash the bugs! Shoot them with the space bar.',
  'notes.rings': 'Follow the rings. Pass the next one within 3 seconds and it counts double.',
  'notes.videos': 'Watch each team video to the end. Closing early does not count the piece.',
  'notes.quiz': 'Look up. The challenge balloons in the corners pay 100 points an answer.',
  'notes.virestina': 'Did you know? VIRESTINA® (Authence®) launched in Argentina in September 2026.',
  'notes.marco': 'Did you know? Marco Issenmann is just 29 years old. Tough life!',
  'notes.swarm': 'Careful, Captain! Those bugs will try to sink you. Keep moving and fire.',
  'notes.eggs': 'Look around! Golden Eggs are hidden near here.',
  'notes.jellyfish': 'Jellyfish ahead. They are harmless. So is most of marketing.',

  'diveRadio.speakers.skipper': 'Skipper',
  'diveRadio.speakers.doc': 'Doc',
  'diveRadio.speakers.lookout': 'Lookout',
  'diveRadio.categories.tip': 'tip',
  'diveRadio.categories.fact': 'fact',
  'diveRadio.categories.alert': 'alert',
  'diveRadio.close': 'Esc to close',
  'diveRadio.regionLabel': 'Crew radio',
  radioSpeakerLine: '{speaker} · {category}',

  // The sound dial (Plan 4i).
  'sound.names.song': 'Deep Harvest Song',
  'sound.names.jingle': 'Jingle Bells',
  'sound.names.water': 'Relaxing Water',
  'sound.names.off': 'No sound (Boring)',
  'sound.nudge': 'Pick the music here',
  soundButtonLabel: 'Sound: {name}. Click for the next mode',
  soundButtonTitle: 'Next: {name} (M)',

  // The Christmas season.
  'season.christmas.greeting': "Season's Greetings from GDM",
  'season.christmas.chalkboard': 'Merry Christmas',

  // The rings, Golden Eggs and the quiz balloons.
  ringToast: 'ring',
  chainToast: 'chain',
  eggToast: 'Golden Egg',
  eggsCounter: 'eggs {found}/{total}',
  eggsFoundLabel: 'Golden Eggs found: {found} of {total}',
  'quiz.another': 'Another question',
  'quiz.back': 'Back to the dive',
  'quiz.noMore': 'This challenge has no more questions for you in this dive.',
  'quiz.closed': 'Quiz closed in a bonus dive: only pests score now.',
  'quiz.practice': 'Practice dive: the board checks answers, so this one does not count.',
  'quiz.offline': 'The board is offline: this answer does not count.',
  'quiz.optionsLabel': 'Answers',
  quizToast: 'quiz',
  quizBalloonTitle: 'Challenge {id}',
  quizQuestionOf: 'Question {number} of {total}',
  quizRightLine: '{points} Right!',
  quizWrongLine: 'Not this one. The answer was {answer}.',
};
