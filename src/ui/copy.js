// Every user-facing string goes through this file, the one door the screens use. The words come
// from the dictionaries in src/ui/lang/ (English is the fallback), and numbers and dates through
// the same block. Brand words the logo paints, the campaign name and key-cap symbols stay literal
// here. No em dashes or en dashes.
//
// The language changes live (onboarding Task 11b): every value built from the dictionaries is an
// `export let`, filled by its onBuild block. buildCopy() runs every block once as this file loads
// and again on each language change (src/ui/lang/index.js setLanguage), so an importer that reads
// a value when it draws gets the new words. Functions here call t() when they run and need no
// rebuild. No importer may copy a value from here into a module-level constant of its own.
import { teamDisplayName } from '../../shared/team-rules.js';
import { t, formatNumber, formatDate, formatTime, formatRelative, upper, onLanguageChange } from './lang/index.js';

const builders = [];
function onBuild(build) {
  builders.push(build);
}

// Rebuilds every value from the language in force.
export function buildCopy() {
  for (const build of builders) build();
}

// The HUD's controls hint (bottom center since Plan 4f, between the Bridge console and the crew
// radio): the short reminder; the How to play cards teach the full set.
export let CONTROLS_LINE;
onBuild(() => {
  CONTROLS_LINE = t('controlsLine');
});

export let TITLE_COPY;
onBuild(() => {
  TITLE_COPY = {
    name: 'Deep Harvest',
    tagline: 'Dive into the GDM year',
    // The title logo's alt text: the name and the tagline painted on its board (Task 16).
    logoAlt: 'Deep Harvest: Dive into the GDM year',
    // The menu bar (Plan 4i): START DIVE behind the cursor glyph; START with the window tag when
    // the game is closed; Share's visible label, with its full action as the item's accessible name.
    start: t('title.start'),
    startClosed: t('title.startClosed'),
    howTo: t('title.howTo'),
    leaderboard: t('title.leaderboard'),
    share: t('title.share'),
    shareLabel: t('title.shareLabel'),
    offline: t('title.offline'),
    comingSoon: t('title.comingSoon'),
    menuLabel: t('title.menuLabel'),
    gdmLogoAlt: 'GDM, Global Digital Marketing',
    syngentaLogoAlt: 'Syngenta',
    menuCursor: '>',
  };
});

export let CANVAS_LABEL;
onBuild(() => {
  CANVAS_LABEL = t('canvasLabel');
});

// The loading screen (Task 15). index.html carries these words too, so they show before the
// bundle runs; tests/ui/copy.test.js keeps the two in step, as it does for the page title.
export let LOADING_COPY;
onBuild(() => {
  LOADING_COPY = { label: t('loading.label') };
});

// The controls as keys, for the keyboard picture on the Pause card (Task 18, src/ui/keys-figure.js,
// which reads `keys` and `label`) and for Steer the sub on How to play (src/ui/how-to-play.js,
// which reads `howToKeys` when present, else `keys`, and `howToLabel`, and skips the `hint` row). The arrows are plain Unicode arrows, not dashes.
export let CONTROLS_KEYS;
onBuild(() => {
  CONTROLS_KEYS = [
    { id: 'move', keys: ['↑', '↓'], label: t('controlsKeys.move.label'), howToLabel: t('controlsKeys.move.howToLabel') },
    { id: 'turn', keys: ['←', '→'], label: t('controlsKeys.turn.label'), howToLabel: t('controlsKeys.turn.howToLabel') },
    { id: 'climb', keys: ['W', 'S'], label: t('controlsKeys.climb.label'), howToLabel: t('controlsKeys.climb.howToLabel') },
    {
      id: 'look',
      keys: [],
      mouse: true,
      howToKeys: [t('controlsKeys.look.howToKeys.0')],
      label: t('controlsKeys.look.label'),
      howToLabel: t('controlsKeys.look.howToLabel'),
    },
    { id: 'fire', keys: ['Space'], label: t('controlsKeys.fire.label'), howToLabel: t('controlsKeys.fire.howToLabel') },
    { id: 'pause', keys: ['Esc'], label: t('controlsKeys.pause.label'), howToLabel: t('controlsKeys.pause.howToLabel') },
    { id: 'hint', keys: ['H'], label: t('controlsKeys.hint.label'), howToLabel: t('controlsKeys.hint.howToLabel') },
  ];
});

// What a screen reader reads for the keyboard picture.
export let CONTROLS_FIGURE_LABEL;
onBuild(() => {
  CONTROLS_FIGURE_LABEL = t('controlsFigureLabel');
});

// How to play (revision 8a, Claude Design handoff of 2026-10-05): one screen over the dimmed tank,
// the mission card (the videos) on the left, the controls and How you win on the right. The steer
// rows are CONTROLS_KEYS in `controls` order (two columns, read across). The pill comes from
// config.scoring.video through missionPoints, so the points are not typed in here. The `id` of a chip
// or a win line picks its colour in styles.css. Golden Eggs stay in the game, not on this screen.
export let HOW_TO_PLAY;
onBuild(() => {
  HOW_TO_PLAY = {
    title: t('howToPlay.title'),
    mission: {
      head: t('howToPlay.mission.head'),
      text: t('howToPlay.mission.text'),
      extrasLabel: t('howToPlay.mission.extrasLabel'),
      extras: [
        { id: 'rings', name: t('howToPlay.mission.extras.rings.name') },
        { id: 'bugs', name: t('howToPlay.mission.extras.bugs.name') },
        { id: 'quiz', name: t('howToPlay.mission.extras.quiz.name') },
      ],
    },
    steerTitle: t('howToPlay.steerTitle'),
    controls: ['move', 'turn', 'climb', 'fire', 'look', 'pause'],
    winTitle: t('howToPlay.winTitle'),
    wins: [
      { id: 'videos', head: t('howToPlay.wins.videos.head') },
      { id: 'extras', head: t('howToPlay.wins.extras.head') },
      { id: 'team', head: t('howToPlay.wins.team.head') },
    ],
    needAccount: t('howToPlay.needAccount'),
    // Between the team's display name and its functional name in the player line.
    playerSeparator: t('howToPlay.playerSeparator'),
    buttons: {
      back: t('howToPlay.buttons.back'),
      dive: t('howToPlay.buttons.dive'),
      login: t('howToPlay.buttons.login'),
      // Step 4 of the first run: the first dive, or the menu while the window is closed.
      startFirstRunDive: t('howToPlay.buttons.startFirstRunDive'),
      toMenu: t('howToPlay.buttons.toMenu'),
    },
  };
});

// The mission pill from config.scoring: '+1,000 each'.
export const missionPoints = (scoring) => t('missionPoints', { points: signedPoints(scoring.video) });

export let PAUSE_CARD;
onBuild(() => {
  PAUSE_CARD = {
    title: t('pause.title'),
    lines: [t('pause.lines.0')],
    buttons: [
      { id: 'resume', label: t('pause.buttons.resume.label') },
      { id: 'restart', label: t('pause.buttons.restart.label') },
      { id: 'menu', label: t('pause.buttons.menu.label') },
    ],
  };
});

// Low-detail mode (Plan 4b spec 7): the toast when the game switches by itself, and the Pause card's
// toggle, which names the level now.
export let LOW_DETAIL_TOAST;
onBuild(() => {
  LOW_DETAIL_TOAST = t('lowDetailToast');
});
export const detailButton = (level) => ({ id: 'detail', label: level === 'low' ? t('detailButton.low') : t('detailButton.high') });

// The Pause card of a bonus dive (Plan 4c spec 5.4): the score is already on the board, so there is
// no Restart and no Stop confirmation; Surface and save sends the finish and shows the End card.
export let BONUS_PAUSE_CARD;
onBuild(() => {
  BONUS_PAUSE_CARD = {
    title: t('bonusPause.title'),
    lines: [t('bonusPause.lines.0')],
    buttons: [
      { id: 'resume', label: t('bonusPause.buttons.resume.label') },
      { id: 'surface', label: t('bonusPause.buttons.surface.label') },
      { id: 'menu', label: t('bonusPause.buttons.menu.label') },
    ],
  };
});

// Shown before Restart or Main menu from the Pause card; the safe choice comes first and takes Esc (Enrique, 2026-10-01).
// The Stop confirmation (Enrique, 2026-10-01; partial dives 2026-12-11): an online dive that scored
// keeps its points; a practice dive (no server run) still loses them; with nothing scored the card
// only asks. score: the dive's score now; saved: whether leaving sends it to the board.
export function confirmStopCard({ score, saved }) {
  const lines =
    score <= 0
      ? [t('confirmStopCard.nothing')]
      : saved
        ? [t('confirmStopCard.saved', { points: formatScore(score) })]
        : [t('confirmStopCard.practice')];
  return {
    title: t('confirmStopCard.title'),
    lines,
    buttons: [
      { id: 'back', label: t('confirmStopCard.buttons.back.label') },
      { id: 'stop', label: t('confirmStopCard.buttons.stop.label') },
    ],
  };
}

export const teamVideoLabel = (title) => t('teamVideoLabel', { title });

export const piecesFoundLabel = (count, total) => t('piecesFoundLabel', { count, total });

export const formatScore = (score) => formatNumber(score);

export const scoreLabel = (score) => t('scoreLabel', { score: formatScore(score) });

export let VIDEO_COPY;
onBuild(() => {
  VIDEO_COPY = {
    play: t('video.play'),
    pause: t('video.pause'),
    mute: t('video.mute'),
    unmute: t('video.unmute'),
    volume: t('video.volume'),
    close: t('video.close'),
    retry: t('video.retry'),
    loading: t('video.loading'),
    pressPlay: t('video.pressPlay'),
    keepWatching: t('video.keepWatching'),
    failed: t('video.failed'),
    progress: t('video.progress'),
    timeLeft: (sec) => {
      const whole = Math.max(0, Math.ceil(sec));
      return t('video.timeLeft', { minutes: Math.floor(whole / 60), seconds: String(whole % 60).padStart(2, '0') });
    },
    watched: t('video.watched'),
    reward: (points) => t('video.reward', { points: formatScore(points) }),
    found: (points) => t('video.found', { points: formatScore(points) }),
    inEnglish: t('video.inEnglish'),
  };
});

// Toast text for points, with a plain hyphen-minus for losses: '+50', '-25', '+1,000 Team 3'.
export const signedPoints = (points) => `${points < 0 ? '-' : '+'}${formatScore(Math.abs(points))}`;

export const pointsToast = (points, label = '') => (label ? `${signedPoints(points)} ${label}` : signedPoints(points));

// The End card (Plan 4c): the celebration over the stopped tank.
// The total comes from scoreRun, so the card never repeats Enrique's rule; each cell shows the
// points one source earned and its count.
export let END_CARD;
onBuild(() => {
  END_CARD = {
    badge: t('end.badge'),
    title: t('end.title'),
    bonusTitle: t('end.bonusTitle'),
    newBest: t('end.newBest'),
    // Under the two main buttons. Only pests score in a bonus dive (spec decision 1).
    keepHint: t('end.keepHint'),
    // The HUD tag beside the score during a bonus dive.
    bonusTag: t('end.bonusTag'),
    buttons: {
      keep: t('end.buttons.keep'),
      again: t('end.buttons.again'),
      share: t('end.buttons.share'),
      leaderboard: t('end.buttons.leaderboard'),
      menu: t('end.buttons.menu'),
    },
  };
});

// The breakdown cells: videos, Golden Eggs, rings (only when the dive passed one), quiz (only
// with a right answer, Plan 4d), pests hit, pest touches. tone names the cell's color in styles.css.
export function endCard(counts, score, scoring, { bonus = false } = {}) {
  const cells = [
    { id: 'videos', points: counts.videos * scoring.video, label: t('endCard.cells.videos', { count: counts.videos }), tone: 'videos' },
    { id: 'eggs', points: counts.eggs * scoring.goldenEgg, label: t('endCard.cells.eggs', { count: counts.eggs }), tone: 'eggs' },
  ];
  if (counts.rings > 0) {
    const rings = t('endCard.cells.rings', { count: counts.rings });
    cells.push({
      id: 'rings',
      points: counts.rings * scoring.ring + counts.chainRings * (scoring.chainRing - scoring.ring),
      label: counts.chainRings > 0 ? t('endCard.cells.ringsChained', { rings, count: counts.chainRings }) : rings,
      tone: 'rings',
    });
  }
  if (counts.quizCorrect > 0) {
    cells.push({
      id: 'quiz',
      points: counts.quizCorrect * scoring.quizCorrect,
      label: t('endCard.cells.quiz', { count: counts.quizCorrect }),
      tone: 'quiz',
    });
  }
  cells.push(
    { id: 'pestHits', points: counts.pestHits * scoring.pestHit, label: t('endCard.cells.pestHits', { count: counts.pestHits }), tone: 'pests' },
    {
      id: 'pestTouches',
      points: counts.pestTouches * scoring.pestTouch,
      label: t('endCard.cells.pestTouches', { count: counts.pestTouches }),
      tone: 'touches',
    },
  );
  return {
    badge: END_CARD.badge,
    title: bonus ? END_CARD.bonusTitle : END_CARD.title,
    score,
    cells,
    hint: END_CARD.keepHint,
    // In tab order (spec 4.1). Keep diving is first: focused on open, Enter and Escape choose it.
    // Share copies the dive's text and keeps the card open (stay, Plan 4 spec 4.4).
    buttons: [
      { id: 'keep', label: END_CARD.buttons.keep },
      { id: 'again', label: END_CARD.buttons.again },
      { id: 'share', label: END_CARD.buttons.share, stay: true },
      { id: 'leaderboard', label: END_CARD.buttons.leaderboard },
      { id: 'menu', label: END_CARD.buttons.menu },
    ],
  };
}

export let GPU_COPY;
onBuild(() => {
  GPU_COPY = {
    title: t('gpu.title'),
    intro: t('gpu.intro'),
    chrome: t('gpu.chrome'),
    edge: t('gpu.edge'),
    softwareBanner: t('gpu.softwareBanner'),
    dismiss: t('gpu.dismiss'),
  };
});

// The zone 5 projector screen (Plan 4 spec 5.2): the title card's words, and the card shown for
// a highlight whose image has not arrived.
export const PROJECTOR_TITLE = 'GDM Crazy 2026';
export const projectorPlaceholder = (number) => t('projectorPlaceholder', { number });


// Crew radio dive notes (Plan 2b): the content, a list a non-developer can edit. Each note has an
// id (unique), a category ('tip', 'fact' or 'alert'), a speaker ('skipper' for tips, 'doc' for
// facts, 'lookout' for alerts), an icon (src/ui/note-icons.js: 'bug', 'ring', 'play', 'balloon',
// 'warning', 'jelly' and 'egg' sit as a badge on the speaker's portrait; 'virestina', a brand mark, and 'doc-old', the Doc's old
// man portrait, take the portrait's place) and a text of at most 80 characters (two lines). An
// alert also has a trigger: 'swarm' (first time near a pest swarm), 'eggs' (first time near a
// Golden Egg) or 'jellyfish' (first time near the jellyfish, Plan 4b). Tips and facts show on a
// timer in this order; alerts show when their trigger holds. The texts live in the dictionaries
// as notes.<id>.
export let DIVE_NOTES;
onBuild(() => {
  DIVE_NOTES = [
    { id: 'bugs', category: 'tip', speaker: 'skipper', icon: 'bug', text: t('notes.bugs') },
    { id: 'rings', category: 'tip', speaker: 'skipper', icon: 'ring', text: t('notes.rings') },
    { id: 'videos', category: 'tip', speaker: 'skipper', icon: 'play', text: t('notes.videos') },
    // The quiz balloons (Plan 4d, renamed Challenges in Plan 4h): 100 points is config.scoring.quizCorrect.
    { id: 'quiz', category: 'tip', speaker: 'skipper', icon: 'balloon', text: t('notes.quiz') },
    { id: 'virestina', category: 'fact', speaker: 'doc', icon: 'virestina', text: t('notes.virestina') },
    { id: 'marco', category: 'fact', speaker: 'doc', icon: 'doc-old', text: t('notes.marco') },
    { id: 'swarm', category: 'alert', speaker: 'lookout', icon: 'warning', text: t('notes.swarm'), trigger: 'swarm' },
    { id: 'eggs', category: 'alert', speaker: 'lookout', icon: 'egg', text: t('notes.eggs'), trigger: 'eggs' },
    { id: 'jellyfish', category: 'alert', speaker: 'lookout', icon: 'jelly', text: t('notes.jellyfish'), trigger: 'jellyfish' },
  ];
});

// The crew radio's labels (src/ui/dive-radio.js).
export let DIVE_RADIO_COPY;
onBuild(() => {
  DIVE_RADIO_COPY = {
    speakers: { skipper: t('diveRadio.speakers.skipper'), doc: t('diveRadio.speakers.doc'), lookout: t('diveRadio.speakers.lookout') },
    categories: { tip: t('diveRadio.categories.tip'), fact: t('diveRadio.categories.fact'), alert: t('diveRadio.categories.alert') },
    close: t('diveRadio.close'),
    regionLabel: t('diveRadio.regionLabel'),
  };
});

// The speaker line over a note's text: 'Lookout · alert'.
export const radioSpeakerLine = (note) =>
  t('radioSpeakerLine', { speaker: DIVE_RADIO_COPY.speakers[note.speaker], category: DIVE_RADIO_COPY.categories[note.category] });

// The crew radio's live region: the speaker line, then the note's text.
export const radioLiveLine = (note) =>
  t('radioLiveLine', { speaker: DIVE_RADIO_COPY.speakers[note.speaker], category: DIVE_RADIO_COPY.categories[note.category], text: note.text });

// The sound button, the now playing pill (Plan 4i dial, src/ui/sound-button.js): the modes' names,
// shown on the pill, on the chip and read by screen readers; M moves to the next mode too. nudge is
// the first-visit tag under the pill.
export let SOUND_COPY;
onBuild(() => {
  SOUND_COPY = {
    names: { song: t('sound.names.song'), jingle: t('sound.names.jingle'), water: t('sound.names.water'), off: t('sound.names.off') },
    nudge: t('sound.nudge'),
  };
});
// The Christmas season (spec 2026-11-24): the greeting the season's scene shows.
export let SEASON_COPY;
onBuild(() => {
  SEASON_COPY = {
    christmas: { greeting: t('season.christmas.greeting'), chalkboard: t('season.christmas.chalkboard') },
  };
});
export const soundButtonLabel = (mode) => t('soundButtonLabel', { name: SOUND_COPY.names[mode] });
// The pill's hover hint: the mode one click away.
export const soundButtonTitle = (next) => t('soundButtonTitle', { name: SOUND_COPY.names[next] });

// The rings (Plan 4b, main design 4.8): the toasts '+25 ring' and '+50 chain'. No ring counter in
// the HUD (its corner holds the score and the pieces); the End card lists them.
export let RING_TOAST;
onBuild(() => {
  RING_TOAST = t('ringToast');
});
export let CHAIN_TOAST;
onBuild(() => {
  CHAIN_TOAST = t('chainToast');
});

// Golden Eggs (Plan 2b): the toast ('+250 Golden Egg'), the HUD counter and its screen-reader label.
export let EGG_TOAST;
onBuild(() => {
  EGG_TOAST = t('eggToast');
});
export const eggsCounter = (found, total) => t('eggsCounter', { found, total });
export const eggsFoundLabel = (found, total) => t('eggsFoundLabel', { found, total });

// The quiz balloons (Plan 4d spec 5, src/ui/quiz-card.js): the card over the frozen tank, the
// toast ('+100 quiz') and the line a balloon says in a bonus dive. The practice and offline lines
// explain why a choice scores nothing then: the server holds the right answers (spec 7).
export let QUIZ_COPY;
onBuild(() => {
  QUIZ_COPY = {
    another: t('quiz.another'),
    back: t('quiz.back'),
    noMore: t('quiz.noMore'),
    closed: t('quiz.closed'),
    practice: t('quiz.practice'),
    offline: t('quiz.offline'),
    optionsLabel: t('quiz.optionsLabel'),
    inEnglish: t('quiz.inEnglish'),
  };
});
export let QUIZ_TOAST;
onBuild(() => {
  QUIZ_TOAST = t('quizToast');
});
export const quizBalloonTitle = (id) => t('quizBalloonTitle', { id });
export const quizQuestionOf = (number, total) => t('quizQuestionOf', { number, total });
export const quizRightLine = (points) => t('quizRightLine', { points: signedPoints(points) });
// answer: the right option's number as the card shows it, 1 to 4.
export const quizWrongLine = (answer) => t('quizWrongLine', { answer });

// The Account card (Plan 4 spec 4.2 and 4.9, src/ui/account-screen.js): Log in and Register tabs,
// between Start and Pick a team.
export let ACCOUNT_COPY;
onBuild(() => {
  ACCOUNT_COPY = {
    title: t('account.title'),
    tabsLabel: t('account.tabsLabel'),
    logIn: t('account.logIn'),
    register: t('account.register'),
    emailLabel: t('account.emailLabel'),
    passwordLabel: t('account.passwordLabel'),
    nameLabel: t('account.nameLabel'),
    continue: t('account.continue'),
    back: t('account.back'),
    forgot: t('account.forgot'),
    forgotLink: t('account.forgotLink'),
    emailTaken: t('account.emailTaken'),
    credentials: t('account.credentials'),
    offline: t('account.offline'),
  };
});
export const accountPasswordHint = (min, max) => t('accountPasswordHint', { min, max });
export const accountPasswordError = (min, max) => t('accountPasswordError', { min, max });
export const accountNameHint = (max) => t('accountNameHint', { max });
export const registerNameError = (max) => t('registerNameError', { max });

// Pick a team (Plan 4 spec 4.3, src/ui/team-picker.js).
export let PICK_COPY;
onBuild(() => {
  PICK_COPY = {
    title: t('pick.title'),
    intro: t('pick.intro'),
    searchLabel: t('pick.searchLabel'),
    searchPlaceholder: t('pick.searchPlaceholder'),
    team: t('pick.team'),
    members: t('pick.members'),
    finished: t('pick.finished'),
    join: t('pick.join'),
    full: t('pick.full'),
    noNickname: t('pick.noNickname'),
    empty: t('pick.empty'),
    noMatch: t('pick.noMatch'),
    loading: t('pick.loading'),
    offline: t('pick.offline'),
    retry: t('pick.retry'),
    filled: t('pick.filled'),
    back: t('pick.back'),
    create: t('pick.create'),
    previous: t('pick.previous'),
    next: t('pick.next'),
    previousLabel: t('pick.previousLabel'),
    nextLabel: t('pick.nextLabel'),
  };
});
export const pickPageLine = (page, pages) => t('pick.pageLine', { page, pages });
export const pickMembers = (members, max) => t('pickMembers', { members, max });
export const pickFinished = (count) => t('pickFinished', { count });
export const pickCount = (count) => t('pickCount', { count });
export const joinLabel = (teamName) => t('joinLabel', { teamName });
// The accessible name of a full team's disabled button: "Drupal: Full".
export const fullLabel = (teamName) => t('fullLabel', { teamName });

// The invite card (team invites spec, Game (title flow)): a ?join= link's team before the title.
// alreadyIn names the player's own team.
export let INVITE_COPY;
onBuild(() => {
  INVITE_COPY = {
    title: (team) => t('invite.title', { team: teamDisplayName(team) }),
    invited: t('invite.invited'),
    members: (n, max) => t('invite.members', { n, max }),
    join: t('invite.join'),
    notNow: t('invite.notNow'),
    logIn: t('invite.logIn'),
    alreadyIn: (team) => t('invite.alreadyIn', { team: teamDisplayName(team) }),
    member: (team) => t('invite.member', { team: teamDisplayName(team) }),
    full: t('invite.full'),
    unknown: t('invite.unknown'),
    ok: t('invite.ok'),
  };
});

// Create a team (team invites spec): one card from Pick your team.
export let CREATE_TEAM_COPY;
onBuild(() => {
  CREATE_TEAM_COPY = {
    title: t('createTeam.title'),
    name: t('createTeam.name'),
    nameHint: (min, max) => t('createTeam.nameHint', { min, max }),
    nameError: (min, max) => t('createTeam.nameError', { min, max }),
    nameTaken: t('createTeam.nameTaken'),
    icon: t('createTeam.icon'),
    color: t('createTeam.color'),
    // The accessible name of one colour swatch: "Color 3".
    colorLabel: (n) => t('createTeam.colorLabel', { n }),
    create: t('createTeam.create'),
    back: t('createTeam.back'),
    failed: t('createTeam.failed'),
  };
});

// The How to play strip for a player in a team (spec 4.9): "Diving as Ana Silva for Los Gauchos".
export const divingFor = (name, teamName) => t('divingFor', { name, teamName });

// The Bridge console (Plan 4f, src/ui/bridge-console.js): who is diving, on the title under the
// menu and in the dive's bottom left corner. Capitals come from upper() (the page's language),
// never from CSS, so screen readers read the names as names. `team` and `next` are team objects
// (nickname, else the functional name, shared/team-rules.js).
const teamUpper = (team) => upper(teamDisplayName(team));
export let BRIDGE;
onBuild(() => {
  BRIDGE = {
    label: t('bridge.label'),
    status: { online: t('bridge.status.online'), standby: t('bridge.status.standby'), offline: t('bridge.status.offline'), guest: t('bridge.status.guest') },
    cardLabel: t('bridge.cardLabel'),
    guestCardLabel: t('bridge.guestCardLabel'),
    diveLabel: t('bridge.diveLabel'),
    captain: (name) => t('bridge.captain', { name: upper(name) }),
    team: (team, rank) => (rank ? t('bridge.team', { team: teamUpper(team), rank }) : teamUpper(team)),
    rank: (rank) => t('bridge.rank', { rank }),
    ranked: (total, gap, next) =>
      next
        ? t('bridge.ranked.next', { total: formatScore(total), gap: formatScore(gap), next: teamUpper(next) })
        : t('bridge.ranked.top', { total: formatScore(total) }),
    unranked: t('bridge.unranked'),
    noTeam: [t('bridge.noTeam.0'), t('bridge.noTeam.1')],
    opens: (iso) => t('bridge.opens', { date: upper(formatDay(iso)) }),
    closedAfter: (iso) => t('bridge.closedAfter', { date: upper(formatDay(iso)) }),
    offline: t('bridge.offline'),
    logOut: t('bridge.logOut'),
    teamPage: t('bridge.teamPage'),
    guest: { name: t('bridge.guest.name'), text: t('bridge.guest.text'), logIn: t('bridge.guest.logIn'), register: t('bridge.guest.register') },
    pieces: t('bridge.pieces'),
    piecesCount: (found, total) => t('bridge.piecesCount', { found, total }),
    sonarLabel: (found, total) => t('bridge.sonarLabel', { found, total }),
    comms: {
      prefix: t('bridge.comms.prefix'),
      gap: (gap, next) => t('bridge.comms.gap', { gap: formatScore(gap), next: teamDisplayName(next) }),
      top: t('bridge.comms.top'),
      noPoints: (team) => t('bridge.comms.noPoints', { team: teamDisplayName(team) }),
      noTeam: t('bridge.comms.noTeam'),
      started: (name) => t('bridge.comms.started', { name }),
      finished: (name, score) => t('bridge.comms.finished', { name, score: formatScore(score) }),
      rankUp: (team, rank) => t('bridge.comms.rankUp', { team: teamDisplayName(team), rank }),
      practice: t('bridge.comms.practice'),
      guest: t('bridge.comms.guest'),
    },
  };
});

// The scoreboard in the HUD during a dive (Plan 3): practice when the server never started the
// run, pending while the dive's events wait for a retry.
export let NET_COPY;
onBuild(() => {
  NET_COPY = {
    practice: t('net.practice'),
    pending: t('net.pending'),
  };
});

// The End card's status line (Plan 3, redrawn in Plan 4c spec 4.2). dive: { mode ('starting',
// 'online' or 'practice'), pending (an event is waiting for a retry), result (finishOutcome in
// src/net/reporter.js), score (the score this finish carried) }.
export let END_STATUS;
onBuild(() => {
  END_STATUS = {
    sending: t('endStatus.sending'),
    pending: t('endStatus.pending'),
    practice: t('endStatus.practice'),
    unranked: t('endStatus.unranked'),
  };
});
export const rankText = (rank) => t('rankText', { rank });
export const rankBestText = (rank, best) => t('rankBestText', { rank, best: formatScore(best) });
export const bestOnlyText = (best) => t('bestOnlyText', { best: formatScore(best) });

// "▲ 6 places": how many places this finish climbed (previousRank minus rank), never for 0 or less.
export const climbText = (places) => t('climbText', { count: places });

// The status line as parts for src/ui/end-card.js: `parts` in order, each { type: 'pill' | 'text' |
// 'climb', text }; `muted` for the waiting states; `team` when the team part may follow (a ranked
// finish), so the card hides it otherwise.
export function endStatusView({ mode, pending, result, score }) {
  if (mode === 'practice') return { parts: [{ type: 'text', text: END_STATUS.practice }], muted: true, team: false };
  if (result?.state === 'ranked') {
    const parts = [];
    const newBest = result.bestScore === score;
    if (result.rank === null) parts.push({ type: 'text', text: bestOnlyText(result.bestScore) });
    else if (newBest) parts.push({ type: 'pill', text: END_CARD.newBest }, { type: 'text', text: rankText(result.rank) });
    else parts.push({ type: 'text', text: rankBestText(result.rank, result.bestScore) });
    const climb = result.previousRank !== null && result.previousRank !== undefined && result.rank !== null ? result.previousRank - result.rank : 0;
    if (climb > 0) parts.push({ type: 'climb', text: climbText(climb) });
    return { parts, muted: false, team: true };
  }
  if (result) return { parts: [{ type: 'text', text: END_STATUS.unranked }], muted: true, team: false };
  return { parts: [{ type: 'text', text: pending ? END_STATUS.pending : END_STATUS.sending }], muted: true, team: false };
}

// The team part of the status line: "Los Gauchos rank 4", or that the team has no points.
export function endTeamText(team) {
  const name = teamDisplayName(team);
  if (team.rank === null || team.rank === undefined) return t('endTeamText.noPoints', { name });
  return t('endTeamText.rank', { name, rank: team.rank });
}

// The title's line once a dive from an earlier visit reached the board (Plan 3).
export const lastDiveNotice = ({ rank, bestScore }) => t('lastDiveNotice', { rank, best: formatScore(bestScore) });

// The Leaderboard screen (Plans 3 and 4, src/ui/leaderboard-screen.js): two tabs, Players and Teams.
export let LEADERBOARD_COPY;
onBuild(() => {
  LEADERBOARD_COPY = {
    title: t('leaderboard.title'),
    tabsLabel: t('leaderboard.tabsLabel'),
    players: t('leaderboard.players'),
    teams: t('leaderboard.teams'),
    rank: t('leaderboard.rank'),
    name: t('leaderboard.name'),
    team: t('leaderboard.team'),
    bestScore: t('leaderboard.bestScore'),
    finishers: t('leaderboard.finishers'),
    total: t('leaderboard.total'),
    noPoints: t('leaderboard.noPoints'),
    loading: t('leaderboard.loading'),
    offline: t('leaderboard.offline'),
    retry: t('leaderboard.retry'),
    empty: t('leaderboard.empty'),
    noTeams: t('leaderboard.noTeams'),
    back: t('leaderboard.back'),
  };
});
export const leaderboardYou = (rank, bestScore) => t('leaderboardYou', { rank, best: formatScore(bestScore) });
// The Teams tab (Plan 4 spec 4.9): "7 of 12" finished of members, "no points yet" for an unranked team.
export const finishedOf = (finishers, members) => t('finishedOf', { finishers, members });
export const teamsFootnote = () => t('teamsFootnote');

// Plan 4: teams on screen. The icons' names for screen readers (src/ui/team-icons.js), by id.
export let TEAM_ICON_NAMES;
onBuild(() => {
  TEAM_ICON_NAMES = {
    anchor: t('teamIconNames.anchor'),
    lighthouse: t('teamIconNames.lighthouse'),
    wave: t('teamIconNames.wave'),
    shell: t('teamIconNames.shell'),
    starfish: t('teamIconNames.starfish'),
    crab: t('teamIconNames.crab'),
    octopus: t('teamIconNames.octopus'),
    'whale-tail': t('teamIconNames.whale-tail'),
    dolphin: t('teamIconNames.dolphin'),
    turtle: t('teamIconNames.turtle'),
    seahorse: t('teamIconNames.seahorse'),
    jellyfish: t('teamIconNames.jellyfish'),
    submarine: t('teamIconNames.submarine'),
    'ship-wheel': t('teamIconNames.ship-wheel'),
    compass: t('teamIconNames.compass'),
    buoy: t('teamIconNames.buoy'),
    coral: t('teamIconNames.coral'),
    kelp: t('teamIconNames.kelp'),
    pearl: t('teamIconNames.pearl'),
    trident: t('teamIconNames.trident'),
  };
});

// "Los Gauchos (DM Argentina)", or the functional name alone while the team has no nickname.
export const teamFullName = (team) => (team.nickname ? t('teamFullName', { nickname: team.nickname, name: team.name }) : team.name);

// The team rank line (spec 4.4). team: the `me` answer's team ({ name, nickname, rank, total,
// behind }). Ranked: "Los Gauchos, rank 4, total 25,600. 180 behind Drupal." (the behind part only
// with withBehind and a team above); unranked: "Los Gauchos has no points yet."
export function teamRankLine(team, { withBehind = true } = {}) {
  const name = teamDisplayName(team);
  if (team.rank === null || team.rank === undefined) return t('teamRankLine.noPoints', { name });
  const total = formatScore(team.total);
  if (!withBehind || !team.behind?.team) return t('teamRankLine.ranked', { name, rank: team.rank, total });
  return t('teamRankLine.rankedBehind', {
    name,
    rank: team.rank,
    total,
    points: formatScore(team.behind.points),
    team: teamDisplayName(team.behind.team),
  });
}

// The Share buttons (spec 4.4): what goes to the clipboard, the toast and the button labels.
export let SHARE_COPY;
onBuild(() => {
  SHARE_COPY = { copied: t('share.copied'), linkCopied: t('share.linkCopied'), button: t('share.button'), failed: t('share.failed') };
});
// The failure line with the text the player copies by hand (src/ui/end-card.js, src/pages/team-page.js).
export const shareFallbackLine = (text) => t('shareFallbackLine', { failed: SHARE_COPY.failed, text });
// The End card's five piece tiles (Plan 4c).
export const pieceTileLabel = (id) => t('pieceTileLabel', { id });

// After a dive: "I scored 6,450 in Deep Harvest. Los Gauchos (DM Argentina) is rank 4. Come and dive: <url>".
export function shareDiveText({ score, team }, url) {
  const parts = [t('shareDiveText.scored', { score: formatScore(score) })];
  if (team && team.rank) parts.push(t('shareDiveText.rank', { team: teamFullName(team), rank: team.rank }));
  parts.push(t('shareDiveText.comeAndDive', { url }));
  return parts.join(' ');
}

// From the team page: "Join Los Gauchos (DM Argentina) in Deep Harvest: <link>".
export const inviteText = (team, link) => t('inviteText', { team: teamFullName(team), link });

// Email fields (spec 4.2): the player types the part before the fixed suffix.
export const emailSuffix = (domain) => `@${domain}`;
export const emailLocalError = (domain) => t('emailLocalError', { domain });

// The open window (Plan 4 spec 4.5): "7 December" in the player's own time zone.
export const formatDay = (iso) => formatDate(iso, { day: 'numeric', month: 'long' });
export const opensOnLine = (iso) => t('opensOnLine', { date: formatDay(iso) });
export const closedOnLine = (iso) => t('closedOnLine', { date: formatDay(iso) });
// The board panel's tag in place of its live line.
export const windowTag = (window, iso) => t(window === 'before' ? 'windowTag.before' : 'windowTag.after', { date: formatDay(iso) });
// Start's tag on the menu bar outside the window (Plan 4i): "OPENS 7 DEC".
export const windowBarTag = (window, iso) =>
  t(window === 'before' ? 'windowBarTag.before' : 'windowBarTag.after', { date: upper(formatDate(iso, { day: 'numeric', month: 'short' })) });

// The title's docked board (Plan 4 spec 4.9, src/ui/title-board.js).
export let TITLE_BOARD_COPY;
onBuild(() => {
  TITLE_BOARD_COPY = {
    title: t('titleBoard.title'),
    teams: t('titleBoard.teams'),
    teamsNote: t('titleBoard.teamsNote'),
    players: t('titleBoard.players'),
    playersNote: t('titleBoard.playersNote'),
    loading: t('titleBoard.loading'),
    empty: t('titleBoard.empty'),
    offline: t('titleBoard.offline'),
    retry: t('titleBoard.retry'),
    full: t('titleBoard.full'),
    logIn: t('titleBoard.logIn'),
    noRank: t('titleBoard.noRank'),
    offlineTag: t('titleBoard.offlineTag'),
  };
});
export const liveLine = (count) => t('liveLine', { count });
export let noRankedTeams;
onBuild(() => {
  noRankedTeams = t('noRankedTeams');
});

// The team page (Plan 4 spec 4.3, team.html, src/pages/team-page.js; mockups 13 and 14).
export let TEAM_PAGE_COPY;
onBuild(() => {
  TEAM_PAGE_COPY = {
    pageTitle: t('teamPage.pageTitle'),
    back: t('teamPage.back'),
    logOut: t('teamPage.logOut'),
    captainTag: t('teamPage.captainTag'),
    youTag: t('teamPage.youTag'),
    members: t('teamPage.members'),
    name: t('teamPage.name'),
    finished: t('teamPage.finished'),
    bestScore: t('teamPage.bestScore'),
    lastDive: t('teamPage.lastDive'),
    yes: t('teamPage.yes'),
    no: t('teamPage.no'),
    notYet: t('teamPage.notYet'),
    makeCaptain: t('teamPage.makeCaptain'),
    remove: t('teamPage.remove'),
    confirm: t('teamPage.confirm'),
    rank: t('teamPage.rank'),
    total: t('teamPage.total'),
    none: t('teamPage.none'),
    nicknameLabel: t('teamPage.nicknameLabel'),
    save: t('teamPage.save'),
    saved: t('teamPage.saved'),
    nicknameTaken: t('teamPage.nicknameTaken'),
    captainNote: t('teamPage.captainNote'),
    leading: t('teamPage.leading'),
    noTeam: t('teamPage.noTeam'),
    loading: t('teamPage.loading'),
    offline: t('teamPage.offline'),
    failed: t('teamPage.failed'),
    invite: t('teamPage.invite'),
    leave: t('teamPage.leave'),
    leaveConfirm: t('teamPage.leaveConfirm'),
  };
});
export const nicknameHint = (min, max, name) => t('nicknameHint', { min, max, name });
export const nicknameError = (min, max) => t('nicknameError', { min, max });
export const membersCount = (members, max, finishers) => t('membersCount', { members, max, count: finishers });
export const teamBehindLine = (team) => {
  if (team.rank === null || team.rank === undefined) return t('teamBehindLine.noPoints');
  if (!team.behind?.team) return TEAM_PAGE_COPY.leading;
  return t('teamBehindLine.behind', { points: formatScore(team.behind.points), team: teamDisplayName(team.behind.team) });
};
export const shareCopiesLine = (text) => t('shareCopiesLine', { text });
// The Remove button once it asks for confirmation: "Remove: Sure?".
export const confirmLabel = (label) => t('confirmLabel', { label, confirm: TEAM_PAGE_COPY.confirm });
// The Members stat tile's small part: "7" then " of 12".
export const ofTotal = (total) => t('ofTotal', { total });
// "3 Dec 14:20" in the viewer's time zone.
export const diveTime = (iso) =>
  t('diveTime', { day: formatDate(iso, { day: 'numeric', month: 'short' }), time: formatTime(iso, { hour: '2-digit', minute: '2-digit' }) });

// The intro video (Plan 4g): the Skip button, the Play button shown when the browser refuses to
// start the video, the loading ring's label, the layer's name. No caption: the video speaks alone
// (Enrique, 2026-10-04).
export let INTRO_COPY;
onBuild(() => {
  INTRO_COPY = {
    skip: t('intro.skip'),
    play: t('intro.play'),
    loading: t('intro.loading'),
    label: t('intro.label'),
  };
});

// Admin page: English only (P1)
// The organizers' page (/admin.html) is not translated; its words stay literal below.

// The admin page (Plan 4 spec 4.6, admin.html, src/pages/admin-page.js; mockups 15 to 18).
export const ADMIN_COPY = {
  pageTitle: 'Deep Harvest admin',
  tabs: { teams: 'Teams', players: 'Players', questions: 'Questions', thanks: 'Notes', settings: 'Settings', report: 'Report' },
  tabsLabel: 'Admin sections',
  adminTag: 'admin',
  logOut: 'Log out',
  notAdmin: 'This page is for the organizers. Log in with an admin account.',
  loading: 'Loading...',
  offline: 'The server could not be reached. Try again in a moment.',
  failed: 'That did not work. Try again in a moment.',
  saved: 'Saved.',
  confirm: 'Sure?',
  cancel: 'Cancel',
  save: 'Save',
  // Teams
  teamsTitle: 'Teams',
  inviteLink: 'Invite link',
  playerMade: 'Player-made',
  teamSearch: 'Search by nickname or team name',
  nickname: 'Nickname',
  functionalName: 'Functional name',
  captain: 'Captain',
  members: 'Members',
  finished: 'Finished',
  total: 'Total',
  noNickname: '(none)',
  noCaptain: 'Not set',
  edit: 'Edit',
  setCaptain: 'Set captain',
  delete: 'Delete',
  onlyEmpty: 'Only empty teams',
  createTeam: 'Create team',
  editTeam: 'Edit team',
  optional: '(optional)',
  nicknameHint: 'The captain can set or change it later. 2 to 24 characters.',
  icon: 'Icon',
  color: 'Color',
  captainEmail: 'Captain email',
  captainHint: 'Must be a registered player. They move into this team.',
  captainPick: 'Captain',
  captainNone: 'No captain',
  nameTaken: 'Another team already has that functional name.',
  nicknameTaken: 'Another team already has that nickname.',
  captainUnknown: 'No player has that email yet.',
  badName: 'Use 2 to 40 characters for the functional name.',
  badNickname: 'Use 2 to 24 characters for the nickname.',
  pickIcon: 'Pick an icon.',
  pickColor: 'Pick a color.',
  notEmpty: 'Only an empty team can be deleted.',
  // Players
  playersTitle: 'Players',
  playerSearch: 'Search by name or email',
  name: 'Name',
  email: 'Email',
  team: 'Team',
  role: 'Role',
  runs: 'Runs',
  best: 'Best',
  lastDive: 'Last dive',
  hiddenTag: 'Hidden',
  noTeam: 'No team',
  editPlayer: 'Edit player',
  pickPlayer: 'Pick a player in the list to edit them.',
  displayName: 'Display name',
  rolePlayer: 'Player',
  roleAdmin: 'Admin',
  hidden: 'Hidden from the boards',
  newPassword: 'New password',
  newPasswordPlaceholder: 'Type a new password',
  passwordHint: "Ends this player's sessions. Tell them the new one in Teams.",
  emailTaken: 'Another player already has that email.',
  badPassword: 'Use 8 to 72 characters for the password.',
  draft: 'Draft',
  published: 'Published',
  publish: 'Publish',
  // Questions (Plan 4d spec 8)
  thanksTitle: 'Thank-you notes',
  thanksNote: 'Notes appear in the game as soon as they are sent. Players see them as Anonymous; only admins see who wrote them.',
  thanksNoteHead: 'Note',
  thanksAuthor: 'Written by',
  thanksSent: 'Sent',
  thanksAction: 'Action',
  remove: 'Remove',
  restore: 'Restore',
  thanksCounts: (shown, removed) => `${shown} shown in the game · ${removed} removed`,
  removedBy: (name) => `Removed by ${name}`,
  questionsTitle: 'Questions',
  question: 'Question',
  answers: 'Answers',
  rightAnswer: 'Right answer',
  balloon: 'Challenge',
  addQuestion: 'Add question',
  editQuestion: 'Edit question',
  up: 'Up',
  down: 'Down',
  unpublish: 'Unpublish',
  publishedCheck: 'Published (reaches the game)',
  noQuestions: 'No questions yet.',
  badQuestion: 'Check the question (1 to 160 characters), the four answers (1 to 60 each) and the right one.',
  // Settings
  settingsTitle: 'Settings',
  settingsIntro: 'Outside the window the title says when the game opens, and Start is off for players. Admins can always dive.',
  opensAt: 'Opens at',
  closesAt: 'Closes at',
  cap: 'Team size cap',
  capHint: 'Join turns into "Full" once a team reaches it.',
  badSettings: 'Check the dates and the cap (a whole number from 1).',
  badWindow: 'The game must open before it closes. Check the two dates.',
  isOpen: 'The game is open.',
  // Report
  reportTitle: 'Report',
  reportIntro:
    'One row per player: name, email, team, hidden, runs, finished runs, flagged runs, best score, videos watched, eggs found, rings passed, chain rings, time played.',
  download: 'Download CSV',
  downloaded: 'Downloaded.',
  flagNote: 'A gamed run is flagged in Neon with the SQL in docs/organizer-playbook.md.',
};
// The Questions tab (Plan 4d): the four corners by balloon id, the note under the title, a balloon's
// count, a question's line ("3 · Published · answer 2") and the line a full balloon answers Add with.
export const QUIZ_BALLOON_CORNERS = { 1: 'back left, by the jellyfish', 2: 'back right', 3: 'front left', 4: 'front right' };
export const questionsNote = (max) => `up to ${max} a challenge · published questions reach the game`;
export const questionsCount = (count, max) => `${count} of ${max}`;
export const questionMeta = (number, published, correct) => `${number} · ${published ? ADMIN_COPY.published : ADMIN_COPY.draft} · answer ${correct + 1}`;
export const balloonFull = (id, max) => `Challenge ${id} has its ${max} questions.`;
export const charCount = (length, max) => `${length} / ${max}`;
// A short date, for example 2 Dec (the admin's Players tab, last dive).
export const shortDate = (iso) => formatDate(iso, { day: 'numeric', month: 'short' });
export const teamsCount = (teams, players) => `${teams} team${teams === 1 ? '' : 's'} · ${players} player${players === 1 ? '' : 's'}`;
export const playersCount = (count) => `${count} player${count === 1 ? '' : 's'}`;
export const whoLine = (name, role) => (role === 'admin' ? `${name} · ${ADMIN_COPY.adminTag}` : name);
export const reportError = (status) => `The report could not be made (error ${status}).`;


// The language pill. The names are literal and the same in every language (no flags, no
// translation); the label and the button's accessible name follow the page's language.
export let LANGUAGE_COPY;
onBuild(() => {
  LANGUAGE_COPY = {
    names: { en: 'English', es: 'Español', 'pt-BR': 'Português' },
    label: t('language.label'),
    pill: (name) => t('language.pill', { name }),
  };
});

// The first run (onboarding spec section 4): the progress line shared by every step and step 1.
export let FIRST_RUN_COPY;
onBuild(() => {
  FIRST_RUN_COPY = {
    progress: (step, total) => t('firstRun.progress', { step, total }),
    progressLabel: (step, total) => t('firstRun.progressLabel', { step, total }),
    welcome: {
      goal: t('firstRun.welcome.goal'),
      invited: (team) => t('firstRun.welcome.invited', { team: teamDisplayName(team) }),
      language: t('firstRun.welcome.language'),
      start: t('firstRun.welcome.start'),
      already: t('firstRun.welcome.already'),
      logIn: t('firstRun.welcome.logIn'),
    },
    // Step 2 (the Account form's own lines are ACCOUNT_COPY) and step 3 (the list's own lines are
    // PICK_COPY and INVITE_COPY).
    you: {
      already: t('firstRun.you.already'),
      logIn: t('firstRun.you.logIn'),
    },
    team: {
      title: t('firstRun.team.title'),
      lede: t('firstRun.team.lede'),
      search: t('firstRun.team.search'),
      notHere: t('firstRun.team.notHere'),
      create: t('firstRun.team.create'),
      later: t('firstRun.team.later'),
      back: t('firstRun.team.back'),
    },
  };
});

// The thank-you board: the word on its plank, the Write pill and the card.
export let THANKS_COPY;
onBuild(() => {
  THANKS_COPY = {
    board: t('thanks.board'),
    prompt: t('thanks.prompt'),
    write: t('thanks.write'),
    title: t('thanks.title'),
    label: t('thanks.label'),
    placeholder: t('thanks.placeholder'),
    anonymous: t('thanks.anonymous'),
    send: t('thanks.send'),
    sending: t('thanks.sending'),
    sent: t('thanks.sent'),
    listTitle: t('thanks.listTitle'),
    author: t('thanks.author'),
    yours: t('thanks.yours'),
    more: t('thanks.more'),
    empty: t('thanks.empty'),
    loadFailed: t('thanks.loadFailed'),
    sendFailed: t('thanks.sendFailed'),
    session: t('thanks.session'),
    back: t('thanks.back'),
    escHint: t('thanks.escHint'),
    read: t('thanks.read'),
    wallHint: t('thanks.wallHint'),
    close: t('thanks.close'),
  };
});
export const thanksCounter = (count, max) => t('thanks.counter', { count, max });
export const thanksTotal = (count) => t('thanks.total', { count });
export const thanksWallTotal = (count) => t('thanks.wallTotal', { count });
export const thanksLimit = (count) => t('thanks.limit', { count });
// "Anonymous · 2 hours ago": `then` and `now` are times.
// "2 hours ago" alone, for a slip on the wall.
export const thanksAgo = (then, now) => formatRelative(then, now);
export const thanksMeta = (author, then, now) => t('thanks.meta', { author, ago: formatRelative(then, now) });

// Built once now, and again on every language change. This listener is the first one added (this
// file loads before any screen), so the screens that redraw on a change read the new words.
buildCopy();
onLanguageChange(buildCopy);
