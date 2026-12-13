// Every user-facing string goes through this file, the one door the screens use. The words come
// from the dictionaries in src/ui/lang/ (English is the fallback), and numbers and dates through
// the same block. Brand words the logo paints, the campaign name and key-cap symbols stay literal
// here. No em dashes or en dashes.
import { teamDisplayName } from '../../shared/team-rules.js';
import { t, formatNumber } from './lang/index.js';

// The HUD's controls hint (bottom center since Plan 4f, between the Bridge console and the crew
// radio): the short reminder; the How to play cards teach the full set.
export const CONTROLS_LINE = t('controlsLine');

export const TITLE_COPY = {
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

export const CANVAS_LABEL = t('canvasLabel');

// The loading screen (Task 15). index.html carries these words too, so they show before the
// bundle runs; tests/ui/copy.test.js keeps the two in step, as it does for the page title.
export const LOADING_COPY = { label: t('loading.label') };

// The controls as keys, for the keyboard picture on the Pause card (Task 18, src/ui/keys-figure.js,
// which reads `keys` and `label`) and for Steer the sub on How to play (src/ui/how-to-play.js,
// which reads `howToKeys` when present, else `keys`, and `howToLabel`, and skips the `hint` row). The arrows are plain Unicode arrows, not dashes.
export const CONTROLS_KEYS = [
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

// What a screen reader reads for the keyboard picture.
export const CONTROLS_FIGURE_LABEL = t('controlsFigureLabel');

// How to play (revision 8a, Claude Design handoff of 2026-10-05): one screen over the dimmed tank,
// the mission card (the videos) on the left, the controls and How you win on the right. The steer
// rows are CONTROLS_KEYS in `controls` order (two columns, read across). The pill comes from
// config.scoring.video through missionPoints, so the points are not typed in here. The `id` of a chip
// or a win line picks its colour in styles.css. Golden Eggs stay in the game, not on this screen.
export const HOW_TO_PLAY = {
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
  },
};

// The mission pill from config.scoring: '+1,000 each'.
export const missionPoints = (scoring) => t('missionPoints', { points: signedPoints(scoring.video) });

export const PAUSE_CARD = {
  title: t('pause.title'),
  lines: [t('pause.lines.0')],
  buttons: [
    { id: 'resume', label: t('pause.buttons.resume.label') },
    { id: 'restart', label: t('pause.buttons.restart.label') },
    { id: 'menu', label: t('pause.buttons.menu.label') },
  ],
};

// Low-detail mode (Plan 4b spec 7): the toast when the game switches by itself, and the Pause card's
// toggle, which names the level now.
export const LOW_DETAIL_TOAST = t('lowDetailToast');
export const detailButton = (level) => ({ id: 'detail', label: level === 'low' ? t('detailButton.low') : t('detailButton.high') });

// The Pause card of a bonus dive (Plan 4c spec 5.4): the score is already on the board, so there is
// no Restart and no Stop confirmation; Surface and save sends the finish and shows the End card.
export const BONUS_PAUSE_CARD = {
  title: t('bonusPause.title'),
  lines: [t('bonusPause.lines.0')],
  buttons: [
    { id: 'resume', label: t('bonusPause.buttons.resume.label') },
    { id: 'surface', label: t('bonusPause.buttons.surface.label') },
    { id: 'menu', label: t('bonusPause.buttons.menu.label') },
  ],
};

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

export const VIDEO_COPY = {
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
};

// Toast text for points, with a plain hyphen-minus for losses: '+50', '-25', '+1,000 Team 3'.
export const signedPoints = (points) => `${points < 0 ? '-' : '+'}${formatScore(Math.abs(points))}`;

export const pointsToast = (points, label = '') => (label ? `${signedPoints(points)} ${label}` : signedPoints(points));

// The End card (Plan 4c): the celebration over the stopped tank.
// The total comes from scoreRun, so the card never repeats Enrique's rule; each cell shows the
// points one source earned and its count.
export const END_CARD = {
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

export const GPU_COPY = {
  title: t('gpu.title'),
  intro: t('gpu.intro'),
  chrome: t('gpu.chrome'),
  edge: t('gpu.edge'),
  softwareBanner: t('gpu.softwareBanner'),
  dismiss: t('gpu.dismiss'),
};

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
export const DIVE_NOTES = [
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

// The crew radio's labels (src/ui/dive-radio.js).
export const DIVE_RADIO_COPY = {
  speakers: { skipper: t('diveRadio.speakers.skipper'), doc: t('diveRadio.speakers.doc'), lookout: t('diveRadio.speakers.lookout') },
  categories: { tip: t('diveRadio.categories.tip'), fact: t('diveRadio.categories.fact'), alert: t('diveRadio.categories.alert') },
  close: t('diveRadio.close'),
  regionLabel: t('diveRadio.regionLabel'),
};

// The speaker line over a note's text: 'Lookout · alert'.
export const radioSpeakerLine = (note) =>
  t('radioSpeakerLine', { speaker: DIVE_RADIO_COPY.speakers[note.speaker], category: DIVE_RADIO_COPY.categories[note.category] });

// The sound button, the now playing pill (Plan 4i dial, src/ui/sound-button.js): the modes' names,
// shown on the pill, on the chip and read by screen readers; M moves to the next mode too. nudge is
// the first-visit tag under the pill.
export const SOUND_COPY = {
  names: { song: t('sound.names.song'), jingle: t('sound.names.jingle'), water: t('sound.names.water'), off: t('sound.names.off') },
  nudge: t('sound.nudge'),
};
// The Christmas season (spec 2026-11-24): the greeting the season's scene shows.
export const SEASON_COPY = {
  christmas: { greeting: t('season.christmas.greeting'), chalkboard: t('season.christmas.chalkboard') },
};
export const soundButtonLabel = (mode) => t('soundButtonLabel', { name: SOUND_COPY.names[mode] });
// The pill's hover hint: the mode one click away.
export const soundButtonTitle = (next) => t('soundButtonTitle', { name: SOUND_COPY.names[next] });

// The rings (Plan 4b, main design 4.8): the toasts '+25 ring' and '+50 chain'. No ring counter in
// the HUD (its corner holds the score and the pieces); the End card lists them.
export const RING_TOAST = t('ringToast');
export const CHAIN_TOAST = t('chainToast');

// Golden Eggs (Plan 2b): the toast ('+250 Golden Egg'), the HUD counter and its screen-reader label.
export const EGG_TOAST = t('eggToast');
export const eggsCounter = (found, total) => t('eggsCounter', { found, total });
export const eggsFoundLabel = (found, total) => t('eggsFoundLabel', { found, total });

// The quiz balloons (Plan 4d spec 5, src/ui/quiz-card.js): the card over the frozen tank, the
// toast ('+100 quiz') and the line a balloon says in a bonus dive. The practice and offline lines
// explain why a choice scores nothing then: the server holds the right answers (spec 7).
export const QUIZ_COPY = {
  another: t('quiz.another'),
  back: t('quiz.back'),
  noMore: t('quiz.noMore'),
  closed: t('quiz.closed'),
  practice: t('quiz.practice'),
  offline: t('quiz.offline'),
  optionsLabel: t('quiz.optionsLabel'),
};
export const QUIZ_TOAST = t('quizToast');
export const quizBalloonTitle = (id) => t('quizBalloonTitle', { id });
export const quizQuestionOf = (number, total) => t('quizQuestionOf', { number, total });
export const quizRightLine = (points) => t('quizRightLine', { points: signedPoints(points) });
// answer: the right option's number as the card shows it, 1 to 4.
export const quizWrongLine = (answer) => t('quizWrongLine', { answer });

// The Account card (Plan 4 spec 4.2 and 4.9, src/ui/account-screen.js): Log in and Register tabs,
// between Start and Pick a team.
export const ACCOUNT_COPY = {
  title: 'Who is diving?',
  tabsLabel: 'Log in or register',
  logIn: 'Log in',
  register: 'Register',
  emailLabel: 'Work email',
  passwordLabel: 'Password',
  nameLabel: 'Display name',
  continue: 'Continue',
  back: 'Back',
  forgot: 'Forgot your password?',
  forgotLink: 'Email the organizer',
  emailTaken: 'That email already has an account. Log in instead.',
  credentials: 'That email and password do not match.',
  offline: 'The server could not be reached. Try again in a moment.',
};
export const accountPasswordHint = (min, max) => `Pick a password you use nowhere else. ${min} to ${max} characters.`;
export const accountPasswordError = (min, max) => `Use ${min} to ${max} characters for your password.`;
export const accountNameHint = (max) => `How the boards show you. 1 to ${max} characters.`;
export const registerNameError = (max) => `Type your name, 1 to ${max} characters.`;

// Pick a team (Plan 4 spec 4.3, src/ui/team-picker.js).
export const PICK_COPY = {
  title: 'Pick your team',
  intro: 'Join a team from the list or create your own. You can leave your team at any time from the team page.',
  searchLabel: 'Search teams',
  searchPlaceholder: 'Search by nickname or team name',
  team: 'Team',
  members: 'Members',
  finished: 'Finished',
  join: 'Join',
  full: 'Full',
  noNickname: 'No nickname yet',
  empty: 'No teams yet. Create the first one.',
  noMatch: 'No team matches that search.',
  loading: 'Loading the teams...',
  offline: 'The team list could not load.',
  retry: 'Try again',
  filled: 'That team just filled up. Pick another one.',
  back: 'Back',
  create: 'Create a team',
};
export const pickMembers = (members, max) => `${members} of ${max}`;
export const pickFinished = (count) => `${count} finished`;
export const pickCount = (count) => `${count} team${count === 1 ? '' : 's'}`;
export const joinLabel = (teamName) => `Join ${teamName}`;

// The invite card (team invites spec, Game (title flow)): a ?join= link's team before the title.
// alreadyIn names the player's own team.
export const INVITE_COPY = {
  title: (team) => `Join ${teamDisplayName(team)}`,
  invited: 'Your colleagues invited you to their team.',
  members: (n, max) => `${n} of ${max} members`,
  join: 'Join',
  notNow: 'Not now',
  logIn: 'Log in or register to join',
  alreadyIn: (team) => `You're already in ${teamDisplayName(team)}. Leave it from the team page first.`,
  member: (team) => `You're already in ${teamDisplayName(team)}.`,
  full: 'That team is full. Pick another one.',
  unknown: 'That invite link does not work any more. Pick a team from the list.',
  ok: 'OK',
};

// Create a team (team invites spec): one card from Pick your team.
export const CREATE_TEAM_COPY = {
  title: 'Create a team',
  name: 'Team name',
  nameHint: (min, max) => `${min} to ${max} characters. You become its captain.`,
  nameError: (min, max) => `Use ${min} to ${max} characters.`,
  nameTaken: 'Another team already has that name.',
  icon: 'Icon',
  color: 'Color',
  create: 'Create',
  back: 'Back',
  failed: 'That did not work. Try again in a moment.',
};

// The How to play strip for a player in a team (spec 4.9): "Diving as Ana Silva for Los Gauchos".
export const divingFor = (name, teamName) => `Diving as ${name} for ${teamName}`;

// The Bridge console (Plan 4f, src/ui/bridge-console.js): who is diving, on the title under the
// menu and in the dive's bottom left corner. Uppercase is written here, never with CSS, so screen
// readers read the names as names. `team` and `next` are team objects (nickname, else the
// functional name, shared/team-rules.js).
const upper = (team) => teamDisplayName(team).toUpperCase();
export const BRIDGE = {
  label: 'BRIDGE',
  status: { online: 'ONLINE', standby: 'STANDBY', offline: 'OFFLINE', guest: 'NO CAPTAIN' },
  cardLabel: 'Your captain card',
  guestCardLabel: 'Guest captain card',
  diveLabel: 'Bridge console',
  captain: (name) => `CAPT. ${name.toUpperCase()}`,
  team: (team, rank) => (rank ? `${upper(team)} · RANK ${rank}` : upper(team)),
  rank: (rank) => `RANK ${rank}`,
  ranked: (total, gap, next) => (next ? `TOTAL ${formatScore(total)} · ${formatScore(gap)} TO ${upper(next)}` : `TOTAL ${formatScore(total)} · TOP TEAM`),
  unranked: 'NO POINTS YET · DIVE TO SCORE',
  noTeam: ['NO TEAM YET', 'PICK A TEAM TO RANK'],
  opens: (iso) => `TANK OPENS ${formatDay(iso).toUpperCase()}`,
  closedAfter: (iso) => `TANK CLOSED ${formatDay(iso).toUpperCase()}`,
  offline: 'PRACTICE ONLY · NOT RANKED',
  logOut: 'Not you? Log out',
  guest: { name: 'GUEST DIVER', text: "Log in to take command. Guest dives don't count.", logIn: 'Log in', register: 'Register' },
  pieces: 'PIECES',
  piecesCount: (found, total) => `${found} / ${total}`,
  sonarLabel: (found, total) => `Sonar: ${found} of ${total} pieces found`,
  comms: {
    prefix: 'COMMS › ',
    gap: (gap, next) => `${formatScore(gap)} to pass ${teamDisplayName(next)}`,
    top: 'Top team',
    noPoints: (team) => `${teamDisplayName(team)} has no points yet`,
    noTeam: 'No team yet. Your score still counts.',
    started: (name) => `${name} is diving too`,
    finished: (name, score) => `${name} finished: ${formatScore(score)}`,
    rankUp: (team, rank) => `${teamDisplayName(team)} moved up to rank ${rank}`,
    practice: 'Practice dive. Not ranked.',
    guest: 'Log in after this dive to save it',
  },
};

// The scoreboard in the HUD during a dive (Plan 3): practice when the server never started the
// run, pending while the dive's events wait for a retry.
export const NET_COPY = {
  practice: 'scoreboard offline · practice run',
  pending: 'scoreboard offline · your dive is saved',
};

// The End card's status line (Plan 3, redrawn in Plan 4c spec 4.2). dive: { mode ('starting',
// 'online' or 'practice'), pending (an event is waiting for a retry), result (finishOutcome in
// src/net/reporter.js), score (the score this finish carried) }.
export const END_STATUS = {
  sending: 'Saving your score...',
  pending: 'Score pending: the scoreboard is offline. Your score goes up as soon as it is back.',
  practice: 'Practice dive, not on the board.',
  unranked: 'This run could not be ranked.',
};
export const rankText = (rank) => `Rank ${rank}`;
export const rankBestText = (rank, best) => `Rank ${rank} · best ${formatScore(best)}`;
export const bestOnlyText = (best) => `Your best ${formatScore(best)}`;
// Still English-only until the second half moves into the dictionaries (the next task).
const plural = (count, one, many) => `${count} ${count === 1 ? one : many}`;

// "▲ 6 places": how many places this finish climbed (previousRank minus rank), never for 0 or less.
export const climbText = (places) => `▲ ${plural(places, 'place', 'places')}`;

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
  if (team.rank === null || team.rank === undefined) return `${name} has no points yet`;
  return `${name} rank ${team.rank}`;
}

// The title's line once a dive from an earlier visit reached the board (Plan 3).
export const lastDiveNotice = ({ rank, bestScore }) => `Your last dive reached the board: rank ${rank}, best score ${formatScore(bestScore)}.`;

// The Leaderboard screen (Plans 3 and 4, src/ui/leaderboard-screen.js): two tabs, Players and Teams.
export const LEADERBOARD_COPY = {
  title: 'Leaderboard',
  tabsLabel: 'Leaderboard views',
  players: 'Players',
  teams: 'Teams',
  rank: 'Rank',
  name: 'Name',
  team: 'Team',
  bestScore: 'Best score',
  finishers: 'Finished',
  total: 'Total',
  noPoints: 'no points yet',
  loading: 'Loading the board...',
  offline: 'The scoreboard is offline right now.',
  retry: 'Try again',
  empty: 'No finished dives yet. Be the first!',
  noTeams: 'No teams yet.',
  back: 'Back',
};
export const leaderboardYou = (rank, bestScore) => `You: rank ${rank}, best score ${formatScore(bestScore)}.`;
// The Teams tab (Plan 4 spec 4.9): "7 of 12" finished of members, "no points yet" for an unranked team.
export const finishedOf = (finishers, members) => `${finishers} of ${members}`;
export const teamsFootnote = () => "Sum of each member's best score.";

// Plan 4: teams on screen. The icons' names for screen readers (src/ui/team-icons.js), by id.
export const TEAM_ICON_NAMES = {
  anchor: 'anchor',
  lighthouse: 'lighthouse',
  wave: 'wave',
  shell: 'shell',
  starfish: 'starfish',
  crab: 'crab',
  octopus: 'octopus',
  'whale-tail': 'whale tail',
  dolphin: 'dolphin',
  turtle: 'turtle',
  seahorse: 'seahorse',
  jellyfish: 'jellyfish',
  submarine: 'submarine',
  'ship-wheel': 'ship wheel',
  compass: 'compass',
  buoy: 'buoy',
  coral: 'coral',
  kelp: 'kelp',
  pearl: 'pearl',
  trident: 'trident',
};

// "Los Gauchos (DM Argentina)", or the functional name alone while the team has no nickname.
export const teamFullName = (team) => (team.nickname ? `${team.nickname} (${team.name})` : team.name);

// The team rank line (spec 4.4). team: the `me` answer's team ({ name, nickname, rank, total,
// behind }). Ranked: "Los Gauchos, rank 4, total 25,600. 180 behind Drupal." (the behind part only
// with withBehind and a team above); unranked: "Los Gauchos has no points yet."
export function teamRankLine(team, { withBehind = true } = {}) {
  const name = teamDisplayName(team);
  if (team.rank === null || team.rank === undefined) {
    return `${name} has no points yet.`;
  }
  const line = `${name}, rank ${team.rank}, total ${formatScore(team.total)}.`;
  if (!withBehind || !team.behind?.team) return line;
  return `${line} ${formatScore(team.behind.points)} behind ${teamDisplayName(team.behind.team)}.`;
}

// The Share buttons (spec 4.4): what goes to the clipboard, the toast and the button labels.
export const SHARE_COPY = { copied: 'Copied', button: 'Share', failed: 'Copy did not work. Select the text below and copy it.' };
// The End card's five piece tiles (Plan 4c).
export const pieceTileLabel = (id) => `Piece ${id}, found`;

const comeAndDive = (url) => `Come and dive: ${url}`;

// After a dive: "I scored 6,450 in Deep Harvest. Los Gauchos (DM Argentina) is rank 4. Come and dive: <url>".
export function shareDiveText({ score, team }, url) {
  const parts = [`I scored ${formatScore(score)} in Deep Harvest.`];
  if (team && team.rank) parts.push(`${teamFullName(team)} is rank ${team.rank}.`);
  parts.push(comeAndDive(url));
  return parts.join(' ');
}

// From the team page: "Join Los Gauchos (DM Argentina) in Deep Harvest: <link>".
export const inviteText = (team, link) => `Join ${teamFullName(team)} in Deep Harvest: ${link}`;

// Email fields (spec 4.2): the player types the part before the fixed suffix.
export const emailSuffix = (domain) => `@${domain}`;
export const emailLocalError = (domain) => `Type the part of your work email before @${domain}.`;

// The open window (Plan 4 spec 4.5): "7 December" in the player's own time zone.
export const formatDay = (iso) => new Date(iso).toLocaleDateString('en-GB', { day: 'numeric', month: 'long' });
export const opensOnLine = (iso) => `Deep Harvest opens on ${formatDay(iso)}.`;
export const closedOnLine = (iso) => `Deep Harvest closed on ${formatDay(iso)}.`;
// The board panel's tag in place of its live line.
export const windowTag = (window, iso) => `${window === 'before' ? 'opens' : 'closed'} ${formatDay(iso)}`;
// Start's tag on the menu bar outside the window (Plan 4i): "OPENS 7 DEC".
export const windowBarTag = (window, iso) =>
  `${window === 'before' ? 'OPENS' : 'CLOSED'} ${new Date(iso).toLocaleDateString('en-GB', { day: 'numeric', month: 'short' }).toUpperCase()}`;

// The title's docked board (Plan 4 spec 4.9, src/ui/title-board.js).
export const TITLE_BOARD_COPY = {
  title: 'Leaderboard',
  teams: 'Teams',
  teamsNote: 'total of best scores',
  players: 'Players',
  playersNote: 'best score',
  loading: 'Loading the board...',
  empty: 'No finished dives yet. Be the first!',
  offline: 'The scoreboard is offline right now.',
  retry: 'Try again',
  full: 'Full leaderboard',
  logIn: 'Log in to see your rank.',
  noRank: 'Finish a dive to get your rank.',
  offlineTag: 'offline',
};
export const liveLine = (count) => `live, ${formatScore(count)} dive${count === 1 ? '' : 's'} finished`;
export const noRankedTeams = 'No team has points yet.';

// The News drawer (Plan 4 spec 4.5, src/ui/news-drawer.js).
export const NEWS_COPY = {
  tab: 'News',
  tabUnread: 'News, new items',
  title: 'News',
  close: 'Esc or N to close',
  fresh: 'New',
  empty: 'No news yet.',
  loading: 'Loading the news...',
  offline: 'The news could not load.',
};
export const newsDate = (iso) => new Date(iso).toLocaleDateString('en-GB', { day: 'numeric', month: 'short' });

// The team page (Plan 4 spec 4.3, team.html, src/pages/team-page.js; mockups 13 and 14).
export const TEAM_PAGE_COPY = {
  pageTitle: 'Deep Harvest team',
  back: 'Back to the game',
  logOut: 'Log out',
  captainTag: 'Captain',
  youTag: 'You',
  members: 'Members',
  name: 'Name',
  finished: 'Finished',
  bestScore: 'Best score',
  lastDive: 'Last dive',
  yes: 'Yes',
  no: 'No',
  notYet: 'Not yet',
  makeCaptain: 'Make captain',
  remove: 'Remove',
  confirm: 'Sure?',
  rank: 'Rank',
  total: 'Total',
  members: 'Members',
  none: '-',
  nicknameLabel: 'Edit nickname',
  save: 'Save',
  saved: 'Saved.',
  nicknameTaken: 'Another team already has that nickname.',
  captainNote: 'Make captain hands the role over; you then see the member view.',
  leading: 'Leading the board.',
  noTeam: 'You are not in a team yet. Start a dive in the game to pick one.',
  loading: 'Loading the team...',
  offline: 'The team could not load. Try again in a moment.',
  failed: 'That did not work. Try again in a moment.',
  invite: 'Copy invite link',
  leave: 'Leave team',
  leaveConfirm: 'Sure? Leave',
};
export const nicknameHint = (min, max, name) => `${min} to ${max} characters. Shown big on every board; ${name} stays under it.`;
export const nicknameError = (min, max) => `Use ${min} to ${max} characters.`;
export const membersCount = (members, max, finishers) => `${members} of ${max} · ${finishers} finished`;
export const teamBehindLine = (team) => {
  if (team.rank === null || team.rank === undefined) return 'No points yet. Dive to put the team on the board.';
  if (!team.behind?.team) return TEAM_PAGE_COPY.leading;
  return `${formatScore(team.behind.points)} behind ${teamDisplayName(team.behind.team)}.`;
};
export const shareCopiesLine = (text) => `Copies: ${text}`;
// The Members stat tile's small part: "7" then " of 12".
export const ofTotal = (total) => ` of ${total}`;
// "3 Dec 14:20" in the viewer's time zone.
export const diveTime = (iso) => {
  const date = new Date(iso);
  const day = date.toLocaleDateString('en-GB', { day: 'numeric', month: 'short' });
  const time = date.toLocaleTimeString('en-GB', { hour: '2-digit', minute: '2-digit' });
  return `${day} ${time}`;
};

// The admin page (Plan 4 spec 4.6, admin.html, src/pages/admin-page.js; mockups 15 to 18).
export const ADMIN_COPY = {
  pageTitle: 'Deep Harvest admin',
  tabs: { teams: 'Teams', players: 'Players', news: 'News', questions: 'Questions', settings: 'Settings', report: 'Report' },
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
  // News
  newsTitle: 'News',
  newsNote: 'newest first · the drawer shows the latest 10 published',
  draft: 'Draft',
  published: 'Published',
  notPublished: 'Not published',
  writeNews: 'Write news',
  text: 'Text',
  publish: 'Publish',
  saveDraft: 'Save as draft',
  badText: 'Write 1 to 280 characters.',
  // Questions (Plan 4d spec 8)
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
export const newsMeta = (dateText, length, max) => `${dateText} · ${length} / ${max}`;
// The Questions tab (Plan 4d): the four corners by balloon id, the note under the title, a balloon's
// count, a question's line ("3 · Published · answer 2") and the line a full balloon answers Add with.
export const QUIZ_BALLOON_CORNERS = { 1: 'back left, by the jellyfish', 2: 'back right', 3: 'front left', 4: 'front right' };
export const questionsNote = (max) => `up to ${max} a challenge · published questions reach the game`;
export const questionsCount = (count, max) => `${count} of ${max}`;
export const questionMeta = (number, published, correct) => `${number} · ${published ? ADMIN_COPY.published : ADMIN_COPY.draft} · answer ${correct + 1}`;
export const balloonFull = (id, max) => `Challenge ${id} has its ${max} questions.`;
export const charCount = (length, max) => `${length} / ${max}`;
export const teamsCount = (teams, players) => `${teams} team${teams === 1 ? '' : 's'} · ${players} player${players === 1 ? '' : 's'}`;
export const playersCount = (count) => `${count} player${count === 1 ? '' : 's'}`;
export const whoLine = (name, role) => (role === 'admin' ? `${name} · ${ADMIN_COPY.adminTag}` : name);
export const reportError = (status) => `The report could not be made (error ${status}).`;

// The intro video (Plan 4g): the Skip button, the Play button shown when the browser refuses to
// start the video, the loading ring's label, the layer's name. No caption: the video speaks alone
// (Enrique, 2026-10-04).
export const INTRO_COPY = {
  skip: 'Skip intro',
  play: 'Play intro',
  loading: 'Loading the intro',
  label: 'Intro video',
};
