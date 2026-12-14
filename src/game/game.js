import * as THREE from 'three';
import { config } from '../../shared/config.js';
import { createLoop } from './loop.js';
import { createInput } from './input.js';
import { createSubState, stepSub } from './sub-motion.js';
import { clampToTank } from './tank.js';
import { resolveSubCollisions } from './collision.js';
import { createCameraState, stepCamera, stepOrbit } from './follow-camera.js';
import { mulberry32 } from './scatter.js';
import { createSchool, stepSchool } from './school.js';
import { createTriggerState, checkTriggers } from './pieces.js';
import { createQuiz, nextQuestion, spendQuestion, questionCount, balloonState, createBalloonTriggers, checkBalloons } from './quiz.js';
import { createPests, stepPests, bumpSub, visiblePests, livePests, removePest, reviveSwarms } from './pests.js';
import { createRunState, completePiece, recordPestTouch, recordPestHit, completeEgg, beginBonus, scoresPests, recordQuizCorrect, savesOnLeave, finishBreakdown } from './run-state.js';
import { checkEggs } from './eggs.js';
import { ringTrails, checkRings, ringPass } from './rings.js';
import { jellyPoses } from './jelly-drift.js';
import { createSampler, startingDetail, saveDetail } from './detail-mode.js';
import { createTorpedoes, fireTorpedo, stepTorpedoes } from './torpedoes.js';
import { scoreRun } from '../../shared/scoring.js';
import { SEA_THEME } from '../audio/sea-theme.js';
import { JINGLE_THEME } from '../audio/jingle-theme.js';
import { createSound } from '../audio/sound.js';
import { createFlow, sendFlow, stepFlow, worldDt, acceptsInput, isAttract, showsHud, transitionTiming } from './flow.js';
import { introFromUrl } from './intro.js';
import { preloadIntro, playIntro } from '../ui/intro-video.js';
import { titleCameraPose } from './title-camera.js';
import { createBloom, startBloom, stepBloom, bloomAmount } from './bloom.js';
import { createNotes, stepNotes, alertTriggers } from './notes.js';
import { createRenderer, fitToWindow, setRendererDetail } from '../scene/renderer.js';
import { createEnvironment } from '../scene/environment.js';
import { createSubModel } from '../scene/sub-model.js';
import { createFishSchoolMesh } from '../scene/fish-models.js';
import { createPieceModels } from '../scene/piece-models.js';
import { createPestModels } from '../scene/pest-models.js';
import { createTorpedoModels } from '../scene/torpedo-models.js';
import { createZoneBanners } from '../scene/zone-banners.js';
import { createEggModels } from '../scene/egg-models.js';
import { createMantaModel } from '../scene/manta-model.js';
import { createRingModels } from '../scene/rings.js';
import { createTurtleModel } from '../scene/turtle-model.js';
import { createJellyfishModels } from '../scene/jellyfish-models.js';
import { createQuizBalloons } from '../scene/quiz-balloons.js';
import { openVideoModal } from '../ui/video-modal.js';
import { hexColor } from './math.js';
import { createTankDim } from '../ui/tank-dim.js';
import { createHud } from '../ui/hud.js';
import { showCard } from '../ui/cards.js';
import { showEndCard } from '../ui/end-card.js';
import { showQuizCard } from '../ui/quiz-card.js';
import { createThanksPrompt } from '../ui/thanks-prompt.js';
import { showThanksCard } from '../ui/thanks-card.js';
import { showThanksWall } from '../ui/thanks-wall.js';
import { createBoardPrompt, stepBoardPrompt, disarmBoardPrompt, boardPromptVisible } from './thank-board.js';
import { showTitleScreen } from '../ui/title-screen.js';
import { switchLanguage } from '../ui/language-switch.js';
import { language, onLanguageChange } from '../ui/lang/index.js';
import { createKeysFigure } from '../ui/keys-figure.js';
import { createDiveRadio } from '../ui/dive-radio.js';
import { createSoundButton } from '../ui/sound-button.js';
import { isSilent } from '../game/sound-mode.js';
import { showLeaderboardScreen } from '../ui/leaderboard-screen.js';
import { showAccountScreen } from '../ui/account-screen.js';
import { showTeamPicker } from '../ui/team-picker.js';
import { showInviteCard } from '../ui/invite-card.js';
import { takeJoinCode, inviteState } from './invite.js';
import { showHowToPlay } from '../ui/how-to-play.js';
import { createFirstRunShell } from '../ui/first-run.js';
import { showWelcome } from '../ui/first-run-welcome.js';
import { showYou } from '../ui/first-run-you.js';
import { showTeamStep } from '../ui/first-run-team.js';
import { FIRST_RUN_STEPS, firstRunStart, afterAccount, teamNote, afterTeam, accountTab, howToPlayFirst, opensTitleAtOnce, joinOutcome, afterJoin } from './first-run.js';
import { teamTile, teamTileSvg } from '../ui/team-icons.js';
import { copyText, showCopied, LINK_ICON } from '../ui/share.js';
import { titleView } from './title-state.js';
import { bridgeView } from './bridge-state.js';
import { createComms, newDive, receiveEvents, stepComms, defaultComms } from './comms.js';
import { browserStorage, browserSession, loadMe, saveMe, clearMe, loadInvite, saveInvite, clearInvite, loadFirstRunMark, saveFirstRunMark } from '../net/session.js';
import { createApi } from '../net/api.js';
import { createReporter, finishOutcome } from '../net/reporter.js';
import { dropCheckpoint, loadCheckpoints, staleCheckpoints, writeCheckpoint } from '../net/checkpoint.js';
import {
  CONTROLS_LINE,
  CONTROLS_KEYS,
  CONTROLS_FIGURE_LABEL,
  DIVE_NOTES,
  endCard,
  PAUSE_CARD,
  BONUS_PAUSE_CARD,
  confirmStopCard,
  LOW_DETAIL_TOAST,
  detailButton,
  TITLE_COPY,
  pointsToast,
  EGG_TOAST,
  RING_TOAST,
  CHAIN_TOAST,
  QUIZ_COPY,
  QUIZ_TOAST,
  NET_COPY,
  endStatusView,
  endTeamText,
  lastDiveNotice,
  shareDiveText,
  SEASON_COPY,
  opensOnLine,
  closedOnLine,
  THANKS_COPY,
} from '../ui/copy.js';

const STILL = { forward: 0, turn: 0, vertical: 0, fire: false };
const controlsFigure = () => createKeysFigure(CONTROLS_KEYS, CONTROLS_FIGURE_LABEL);
const NO_DRAG = { active: false, deltaX: 0, deltaY: 0 };
const delay = (ms) => new Promise((resolve) => setTimeout(resolve, ms));

// The crew radio's two lists: tips and facts on a timer, alerts on their trigger. Made again on a
// language change (DIVE_NOTES is rebuilt then); the schedule keys the notes by id.
const splitNotes = () => ({ timed: DIVE_NOTES.filter((note) => !note.trigger), alerts: DIVE_NOTES.filter((note) => note.trigger) });

// Wires input, rules, scene and UI. The rules live in the pure modules; this file only connects them.
export function createGame({ canvas, uiRoot, onFrame = () => {} }) {
  const renderer = createRenderer(canvas, config.render);
  const scene = new THREE.Scene();
  const camera = new THREE.PerspectiveCamera(config.camera.fov, 1, 0.1, 400);
  fitToWindow(renderer, camera);
  const reducedMotion = window.matchMedia?.('(prefers-reduced-motion: reduce)')?.matches ?? false;

  const environment = createEnvironment(scene, config);
  // The projector's images load once, the first time the sub comes near the screen (spec 5.2).
  environment.projector?.setReducedMotion(reducedMotion);
  environment.setReducedMotion(reducedMotion);
  const subModel = createSubModel(config.floor, config.subModel, {
    maxSpeed: config.sub.maxSpeed,
    jolt: config.collision.jolt,
    logoUrl: config.brand.gdmLogo,
  });
  scene.add(subModel.group, subModel.shadow, subModel.trail);
  const pieceModels = createPieceModels(config.pieces);
  scene.add(pieceModels.group);
  const pestModels = createPestModels(config.pests, config.pestModel, {
    capacity: config.pieces.length * config.pests.perSwarm,
  });
  scene.add(pestModels.group);
  const torpedoModels = createTorpedoModels(config.torpedoes, config.torpedoModel);
  scene.add(torpedoModels.group);
  const banners = createZoneBanners(config);
  scene.add(banners.group);
  const eggModels = createEggModels(config.eggs, config.eggModel);
  scene.add(eggModels.group);
  const manta = createMantaModel(config.manta);
  scene.add(manta.mesh);
  // The five ring trails (Plan 4b): 30 rings from just ahead of the spawn toward the zones.
  const RINGS = ringTrails(config);
  const ringModels = createRingModels(RINGS, config.rings);
  scene.add(ringModels.mesh);
  // The sea turtle (Plan 4b): a slow loop around the tank's middle, near the sand.
  const turtle = createTurtleModel(config.turtle, config.floor);
  scene.add(turtle.mesh);
  // The jellyfish (Plan 4b): seven in the back left corner, drifting up and down.
  const jellyfish = createJellyfishModels(config.jellyfish);
  scene.add(jellyfish.mesh);
  // The quiz balloons (Plan 4d): four high in the corners; the game sets each one's state.
  const quizBalloons = createQuizBalloons(config.quiz.balloons, config.quiz.model);
  scene.add(quizBalloons.group);

  // Each school keeps its own seeded rng for its whole life: creating it,
  // choosing its fish colors and, every frame, its wander. That is what
  // makes a run repeatable from config.environment.seed.
  const schoolRngs = config.schools.map((_, index) => mulberry32(config.environment.seed + 100 + index));
  const schoolMeshes = config.schools.map((schoolConfig, index) => createFishSchoolMesh(schoolConfig, schoolRngs[index]));
  for (const schoolMesh of schoolMeshes) scene.add(schoolMesh.group);

  const input = createInput(window, canvas);
  const dim = createTankDim(uiRoot, { opacity: config.transition.dimOpacity });
  const hud = createHud(uiRoot, {
    pieces: config.pieces.map((piece) => ({ id: piece.id, color: piece.color, position: piece.position })),
    eggs: config.eggs.length,
    hintText: CONTROLS_LINE,
    hintSeconds: config.hud.hintSeconds,
    toastMs: config.hud.toastMs,
    maxToasts: config.hud.maxToasts,
    // The Bridge console in the dive (Plan 4f): the sonar's numbers and the motion preference.
    bridge: { sonar: config.hud.sonar, reducedMotion },
  });
  // The Write pill (thank-you board): shown near the board for a signed-in player in the dive.
  const thanksPrompt = createThanksPrompt(uiRoot, { onWrite: () => openThanks(), onRead: () => openThanksWall() });
  let boardPrompt = createBoardPrompt();
  const radio = createDiveRadio(uiRoot, {
    notes: config.notes,
    brandMarks: { virestina: config.brand.virestinaMark },
    reducedMotion,
  });
  let diveNotes = splitNotes();
  // The sound (Plan 4i): the song and the water behind one mode, src/audio/sound.js.
  const sound = createSound({ song: SEA_THEME, jingle: JINGLE_THEME }, config.audio);
  // Created as the loading screen fades (start below), with the title screen.
  let soundButton = null;
  // The account (Plan 4 spec 4.9). mode: 'in' (a session: me is the server's `me` answer), 'out'
  // (no session: me has only the settings), or 'offline' (the server is out of reach: me
  // is the copy kept from the last answer, or null, and Start plays a practice dive).
  const storage = browserStorage();
  let account = { mode: 'offline', me: loadMe(storage, config.net.storageKeys.me) };

  // A language change, live (Task 11b): from the title's pill or step 1 of the first run. The
  // switch stores the choice, sets <html lang> and calls setLanguage; copy.js rebuilds first, then
  // the listener below redraws the screens built at boot, and the title or the first-run shell,
  // while open, redraw themselves. No reload, no loading screen.
  const changeLanguage = (code) => switchLanguage(code, { storage, location: window.location, history: window.history, doc: document, languages: config.languages });
  onLanguageChange(() => {
    diveNotes = splitNotes();
    hud.relabel(CONTROLS_LINE);
    radio.relabel();
    soundButton?.relabel();
    environment.thankBoard?.relabel(THANKS_COPY.board);
    thanksPrompt.relabel();
  });

  // The first run (onboarding spec 4.1): four steps after the loading screen for a browser with no
  // player yet. bootMe: the copy of `me` kept from the last visit, read before any answer;
  // heldPlayer: this browser once held a player; marked: the browser's first-run mark, written
  // whenever a player with a team is seen and at every dive start (PF9).
  const bootMe = account.me;
  let heldPlayer = Boolean(bootMe?.player);
  let marked = loadFirstRunMark(storage, config.net.storageKeys.firstRun);
  function markFirstRun() {
    saveFirstRunMark(storage, config.net.storageKeys.firstRun);
    marked = true;
  }
  if (bootMe?.player && bootMe?.team) markFirstRun();

  // An invite link (team invites spec, Game (title flow)): a ?join= code is kept in this tab's
  // sessionStorage, so a reload or Log in keeps it, and leaves the address bar at once. The next
  // title runs the invite card first (runInvite below). pendingInvite: the code, or null.
  const tabStorage = browserSession();
  const inviteKey = config.net.storageKeys.invite;
  const joinLink = takeJoinCode(window.location.search);
  if (joinLink.search !== window.location.search) {
    window.history.replaceState(window.history.state, '', `${window.location.pathname}${joinLink.search}${window.location.hash}`);
  }
  if (joinLink.code) saveInvite(tabStorage, inviteKey, joinLink.code);
  let pendingInvite = joinLink.code ?? loadInvite(tabStorage, inviteKey);

  // Low-detail mode (Plan 4b spec 7): ?low forces it for this load, then the Pause card's remembered
  // toggle; with neither, the sampler measures the first config.detail.sampleSec of play and
  // decides once. detail: the level now.
  let detail = 'high';
  const forcedDetail = startingDetail(window.location.search, storage, config.detail.storageKey);
  let sampler = forcedDetail ? null : createSampler(config.detail);
  function applyDetail(level) {
    detail = level;
    setRendererDetail(renderer, level, config);
    environment.setDetail(level);
    for (const schoolMesh of schoolMeshes) schoolMesh.setDetail(level, config.detail.instanceFactor);
  }
  if (forcedDetail) applyDetail(forcedDetail);

  // The intro video (Plan 4g): on every dive from the title's Start (Enrique, 2026-10-04),
  // ?intro=blue for the deep-blue ending. Start preloads it while the player reads How to play;
  // Dive in plays it (introThenRun below).
  const introQuery = introFromUrl(window.location.search);
  let introVideo = null;
  let introHandle = null;

  // The server link (Plan 3). dive: this dive's server run, { started (resolves the runId, or
  // null for a practice run), runId, mode ('starting', 'online' or 'practice'), pending, result },
  // or null between dives. endScreen: the open End card (src/ui/end-card.js), whose status line
  // follows the finish. sentFinish: the breakdown and score the last finish carried, so a bonus
  // dive (Plan 4c) re-sends only when the counts changed. titleNotice: a ranked finish from an
  // earlier visit, shown once on the title (a function that words it in the language in force).
  let dive = null;
  let endScreen = null;
  let sentFinish = null;
  let titleNotice = null;
  // Partial dives (2026-12-11): the dive just left and the resolver of its notice, so the answer
  // to its finish reaches the title (or the next dive's HUD) when it arrives. Null otherwise.
  let leaving = null;
  const checkpointKey = config.net.storageKeys.checkpoint;
  const api = createApi({ timeoutMs: config.net.timeoutMs });
  const reporter = createReporter({ api, storage, net: config.net, onDelivered });

  let sub;
  let cam;
  let orbit;
  let triggers;
  let run;
  let pests;
  let pestRng;
  let torpedoes;
  let bloom;
  let noteSchedule;
  // The quiz (Plan 4d): each balloon's questions for this dive and the balloon triggers.
  let quiz;
  let balloonTriggers;
  // The Bridge console's comms (Plan 4f): the events queue (src/game/comms.js) and the team's
  // standing from the latest GET /api/team/comms answer ({ rank, total, behind }, or null).
  let comms = createComms();
  let standing = null;
  // Boots into the title screen (src/ui/title-screen.js); openTitle() below drives it.
  let flow = createFlow('title');
  let time = 0;
  let schools;

  function reset() {
    sub = createSubState(config.sub);
    cam = createCameraState(sub, config.camera);
    orbit = { yaw: 0, pitch: 0 };
    triggers = createTriggerState(config.pieces);
    run = createRunState(config.pieces.map((piece) => piece.id), config.eggs.map((egg) => egg.id));
    refreshScore();
    pieceModels.reset();
    hud.setFound([]);
    hud.setEggs(0);
    eggModels.reset();
    ringModels.reset();
    // Every balloon inflated and live for the title's tank; beginDive deals the questions.
    quiz = createQuiz([], Math.random, config.quiz.balloons);
    balloonTriggers = createBalloonTriggers(config.quiz.balloons);
    quizBalloons.reset();
    boardPrompt = createBoardPrompt();
    thanksPrompt.hide();
    subModel.update(sub, STILL, 0);
    schools = config.schools.map((schoolConfig, index) => createSchool(schoolConfig, schoolRngs[index]));
    schools.forEach((school, index) => schoolMeshes[index].update(school, 0));
    // A fresh rng per run, so every run's swarms start the same way.
    pestRng = mulberry32(config.environment.seed + config.pests.seedOffset);
    pests = createPests(config.pieces, config.pests, pestRng);
    torpedoes = createTorpedoes();
    bloom = createBloom(config.zones.map((zone) => zone.id));
    applyBloom();
    noteSchedule = createNotes();
    radio.hide();
    // A dive ends with its run; beginDive starts the next one's.
    dive = null;
    sentFinish = null;
    hud.setNetStatus(null);
    hud.setBonus(false);
    comms = newDive(comms);
    hud.setComms(null);
  }

  // The dive console's view (Plan 4f): the account as the game knows it, its team carrying the
  // standing from the latest comms answer; a guest for a practice dive without a cached player.
  function diveView() {
    const view = bridgeView(account);
    return view.team && standing ? { ...view, team: { ...view.team, ...standing } } : view;
  }

  // The comms line's source (Plan 4f spec 4.5): the team's recent dives and standing, once the run
  // has started and then every config.comms.pollSec while the tab is visible and the player drives.
  // The rank sent is the one shown last, so the server can report a rank gained since. A failed
  // call changes nothing; an answer for an earlier dive is dropped.
  async function pollComms() {
    const current = dive;
    if (!current?.runId || !account.me?.team) return;
    const answer = await api.teamComms(standing?.rank ?? account.me.team.rank ?? null);
    if (dive !== current || answer.status !== 200 || !answer.body) return;
    standing = { rank: answer.body.rank, total: answer.body.total, behind: answer.body.behind };
    comms = receiveEvents(comms, answer.body.recent ?? []);
    hud.setBridge(diveView());
  }

  // The HUD always shows Enrique's scoreRun over the run's counts.
  function refreshScore() {
    hud.setScore(scoreRun(run.counts, config));
    keepCheckpoint();
  }

  // Partial dives, decision D3 (src/net/checkpoint.js): while an online dive is open and has
  // scored, its counts wait in localStorage, so a dive that ends with no exit at all reaches the
  // board on the next visit. Anything else drops this run's entry.
  function keepCheckpoint() {
    const runId = dive?.runId;
    if (!runId) return;
    const score = scoreRun(run.counts, config);
    const breakdown = finishBreakdown(run.counts);
    // Counts already in a finish (the queue holds it) need no checkpoint: a bonus dive writes one
    // again only once its counts move on.
    if (savesOnLeave(run, score) && sentFinish?.key !== JSON.stringify(breakdown)) writeCheckpoint(storage, checkpointKey, runId, { score, breakdown }, Date.now());
    else dropCheckpoint(storage, checkpointKey, runId);
  }

  // Sends the finish of every checkpoint no tab has refreshed for checkpointStaleSec: dives that
  // ended with no exit, here or in another tab.
  function sendStaleCheckpoints() {
    const stale = staleCheckpoints(loadCheckpoints(storage, checkpointKey), Date.now(), config.net.checkpointStaleSec * 1000, dive?.runId ?? null);
    for (const { runId, score, breakdown } of stale) {
      dropCheckpoint(storage, checkpointKey, runId);
      reporter.send(runId, { type: 'finish', score, breakdown });
    }
  }

  // Where the Golden Eggs the player has not found yet hide (the crew radio's eggs alert).
  function unfoundEggPositions() {
    return config.eggs.filter((egg) => !run.foundEggs.includes(egg.id)).map((egg) => egg.position);
  }

  function applyBloom() {
    for (const zone of config.zones) {
      const amount = bloomAmount(bloom, zone.id);
      environment.setBloom(zone.id, amount);
      banners.setBloom(zone.id, amount);
    }
  }

  // The flow's time scale runs or stops the tank (worldDt in update). The loop itself always
  // runs, so the stopped tank keeps rendering behind cards and videos. hudFadeMs fades the HUD
  // in when it comes back (the intro's ending, Plan 4g); 0 shows it at once.
  function applyFlow(next, hudFadeMs = 0) {
    flow = next;
    input.setEnabled(acceptsInput(flow));
    hud.setVisible(showsHud(flow), hudFadeMs);
    // Notes never show over a card, a video or the title.
    if (!acceptsInput(flow)) {
      radio.hide();
      thanksPrompt.hide();
    }
  }

  // Enters the dive: the keys and a leftover focus are cleared, the flow plays, the hint shows.
  function enterDive(hudFadeMs = 0) {
    input.clear();
    // A leftover focused button (the card's, the title menu's or the intro's) could swallow the
    // next Space press instead of letting it reach the tank.
    document.activeElement?.blur?.();
    applyFlow(sendFlow(flow, 'play'), hudFadeMs);
    hud.startHintTimer();
  }

  function startRun() {
    enterDive();
    beginDive();
  }

  // The intro (Plan 4g spec 4): the flow holds in `intro` (the follow camera settling at spawn
  // under the video, no input, no HUD) while the layer plays. The dive begins runLeadSec before
  // the end (or at a skip) so the sub is live when the crossfade reveals the tank; then the HUD
  // fades in, the keys are cleared and the sound returns. A failed intro starts the dive at once.
  async function introThenRun() {
    applyFlow(sendFlow(flow, 'intro'));
    let began = false;
    const beginUnder = () => {
      if (began) return;
      began = true;
      beginDive();
    };
    introHandle = playIntro(uiRoot, {
      intro: config.intro,
      muted: isSilent(soundButton?.mode() ?? config.audio.defaultMode),
      reducedMotion,
      ending: introQuery.ending ?? config.intro.ending,
      video: introVideo,
      onRunLead: beginUnder,
      onPlaying: () => sound.duck(config.audio.introGain),
    });
    introVideo = null;
    const { outcome } = await introHandle.done;
    introHandle = null;
    enterDive(outcome === 'failed' || reducedMotion ? 0 : config.intro.hudFadeMs);
    beginUnder();
    sound.unduck();
  }

  // A fresh quiz for the dive (Plan 4d spec 6): the published pool from the last `me` answer (the
  // cached copy when the server is out of reach), each balloon's questions dealt in a new random
  // order, every balloon live again; a balloon with no questions is a husk from the start.
  function startQuiz() {
    quiz = createQuiz(account.me?.quiz ?? [], mulberry32((Math.random() * 2 ** 32) >>> 0), config.quiz.balloons);
    balloonTriggers = createBalloonTriggers(config.quiz.balloons);
    quizBalloons.reset();
    syncBalloons();
    boardPrompt = createBoardPrompt();
  }

  // Each balloon's look follows its state: live, empty (a husk) or closed (the bonus dive).
  function syncBalloons() {
    for (const balloon of config.quiz.balloons) quizBalloons.setState(balloon.id, balloonState(quiz, balloon.id, run));
  }

  // A new dive asks the server for a run (Plan 3). The tank never waits for the answer: the dive's
  // events wait on `started`, and a dive the server never started plays as a practice run.
  function beginDive() {
    // Any dive start marks the browser: the first run never shows here again (PF9).
    markFirstRun();
    startQuiz();
    hud.setBridge(diveView());
    const current = { started: null, runId: null, mode: 'starting', pending: false, result: null };
    dive = current;
    const online = account.mode === 'in';
    current.started = (online ? reporter.begin() : Promise.resolve({ runId: null, refused: null })).then((started) => {
      // The session ended on the server (a new password, an expired cookie): the next Start asks.
      if (started.refused === 'auth') account = { mode: 'out', me: { ...account.me, player: null, team: null } };
      if (started.runId) {
        current.mode = 'online';
        current.runId = started.runId;
        pollComms();
      } else {
        current.mode = 'practice';
        if (dive === current) hud.setNetStatus(NET_COPY.practice);
      }
      showEndStatus(current);
      return current.runId;
    });
  }

  // Sends one event of a dive once its run has started; a practice dive sends nothing. An event
  // that does not get through waits in the queue, and the HUD says so.
  function report(current, event) {
    if (!current) return;
    current.started.then((runId) => {
      if (!runId) return;
      reporter.send(runId, event).then((delivered) => {
        if (delivered) return;
        current.pending = true;
        if (dive === current) hud.setNetStatus(NET_COPY.pending);
        showEndStatus(current);
      });
    });
  }

  // Every event the server answered, now or on a retry (src/net/reporter.js).
  function onDelivered(item, answer) {
    if (reporter.pending() === 0 && dive?.mode === 'online') hud.setNetStatus(null);
    if (item.event.type !== 'finish') return;
    const result = finishOutcome(answer);
    // The finish of a dive just left: its rank goes to the title it left for, or to the HUD of the
    // dive that Restart began.
    // Matched on the counts too: a bonus dive's earlier finish may answer first.
    if (leaving && leaving.dive.runId === item.runId && leaving.key === JSON.stringify(item.event.breakdown) && !(dive && dive.runId === item.runId)) {
      // The title's line as a function, so a language change words it again (Task 11b).
      const line = result.state === 'ranked' && result.rank !== null ? () => lastDiveNotice(result) : null;
      if (line && dive) hud.showToast(line(), 'notice');
      leaving.resolve(line);
      leaving = null;
      return;
    }
    // Only the answer to the finish the card shows counts (a bonus dive may have sent a newer one).
    const current = dive && dive.runId === item.runId && (!sentFinish || JSON.stringify(item.event.breakdown) === sentFinish.key);
    if (current) {
      dive.result = result;
      showEndStatus(dive);
    } else if (result.state === 'ranked' && result.rank !== null && !(dive && dive.runId === item.runId)) {
      titleNotice = () => lastDiveNotice(result);
    }
  }

  // The End card's status line (Plans 3 and 4, redrawn in Plan 4c): the state of the finish this
  // card shows, then the team part once the board took the dive and a fresh `me` has its rank.
  function showEndStatus(current) {
    if (!endScreen || current !== dive) return;
    endScreen.setStatus(endStatusView({ mode: current.mode, pending: current.pending, result: current.result, score: sentFinish?.score ?? scoreRun(run.counts, config) }));
    if (current.result?.state === 'ranked') refreshAccount().then(showEndTeam);
  }

  function showEndTeam() {
    const team = account.mode === 'in' ? account.me?.team : null;
    if (!endScreen) return;
    endScreen.setTeam(team ? teamTile(team, 24, { tileInk: config.teams.tileInk }) : null, team ? endTeamText(team) : '');
  }

  // Share on the End card (spec 4.4): the dive's text to the clipboard and the Copied toast; when
  // the clipboard refused, a selectable box with the text under the buttons (Plan 4c spec 4.3).
  async function shareDive() {
    if (!endScreen) return;
    const team = account.mode === 'in' ? account.me?.team : null;
    const text = shareDiveText({ score: sentFinish?.score ?? scoreRun(run.counts, config), team }, window.location.origin);
    const copied = await copyText(text);
    if (copied) showCopied(uiRoot, { ms: config.hud.toastMs });
    else endScreen?.showShareFallback(text);
  }

  // The Leaderboard screen, from the title or the End card; "you" comes from the session.
  function openLeaderboard() {
    return showLeaderboardScreen(uiRoot, { load: (view) => api.leaderboard(view), teams: config.teams, teamId: account.me?.team?.id ?? null });
  }

  // The sub's sticker (spec 4.9): the team tile while the game knows the player's team, else none.
  let stickerSvg = null;
  function showTeamSticker() {
    const team = account.mode !== 'out' ? account.me?.team : null;
    const svg = team ? teamTileSvg(team, config.subModel.teamSticker.canvasPx, { tileInk: config.teams.tileInk }) : null;
    if (svg === stickerSvg) return;
    stickerSvg = svg;
    subModel.setTeamSticker(svg);
  }

  // Asks the server who is playing (GET /api/auth/me) and keeps a copy for an offline title.
  async function refreshAccount() {
    const answer = await api.me();
    const key = config.net.storageKeys.me;
    if (answer.status === 200 && answer.body?.player) {
      account = { mode: 'in', me: answer.body };
      saveMe(storage, key, answer.body);
      heldPlayer = true;
      if (answer.body.team) markFirstRun();
    } else if (answer.status === 401 && answer.body?.error === 'auth') {
      account = { mode: 'out', me: { player: null, team: null, settings: answer.body.settings, support: answer.body.support, quiz: answer.body.quiz } };
      clearMe(storage, key);
    } else {
      account = { mode: 'offline', me: loadMe(storage, key) };
    }
    // The standing comes from the latest comms answer; a fresh `me` supersedes it.
    standing = null;
    showTeamSticker();
    return account;
  }

  async function logOut() {
    await api.logout();
    clearMe(storage, config.net.storageKeys.me);
    await refreshAccount();
  }

  // Before How to play (spec 4.9): an offline Start plays a practice dive; logged out, the Account
  // card; without a team, Pick a team. Resolves false when the player backs out of either.
  async function readyToDive() {
    if (account.mode === 'out' && !(await openAccountCard())) return false;
    // The window closed while the title was open (Start was live then): back to the title.
    if (!titleView(account).startEnabled) return false;
    while (account.mode === 'in' && !account.me.team) {
      const picked = await showTeamPicker(uiRoot, { api, teams: config.teams, maxMembers: account.me.settings.maxTeamMembers });
      if (!picked) return false;
      await refreshAccount();
    }
    return account.mode !== 'out';
  }

  // The Account card on a tab, then a fresh `me` when a player came back (resolves true then).
  // The default tab is Register for a browser that never held a player (spec 2.3), else Log in.
  async function openAccountCard(tab = accountTab({ marked, heldPlayer })) {
    const done = await showAccountScreen(uiRoot, { api, config, supportEmail: account.me?.support?.email ?? null, tab });
    if (!done) return false;
    await refreshAccount();
    return true;
  }

  // The pending ?join= code is used up: gone from memory and from this tab's sessionStorage.
  function clearPendingInvite() {
    pendingInvite = null;
    clearInvite(tabStorage, inviteKey);
  }

  // The one join by an invite code (the invite card and step 2 of the first run): the outcome from
  // src/game/first-run.js, a fresh `me` when the player is in a team now, and the code cleared
  // unless the server was out of reach (then it stays for a later title).
  async function joinWithCode(code) {
    const outcome = joinOutcome(await api.joinByCode(code));
    if (outcome === 'joined' || outcome === 'in-team') await refreshAccount();
    if (outcome !== 'offline') clearPendingInvite();
    return outcome;
  }

  // The invite card for a pending ?join= code (team invites spec): the invite preview (no session
  // needed), then the card for its state (src/game/invite.js). Log in opens the Account card and
  // works the state out again with the fresh account: a player who can join now joins at once, with
  // no second card (onboarding spec 2.3); any other state shows the card again. Join joins by the
  // code; a refused join shows the card again in the refusal's state. The code is cleared once the
  // card is answered. Offline, or with the server out of reach, the code stays for a later title.
  // Resolves 'joined' when a join followed an Account card this call opened (decision 6), else
  // undefined.
  async function runInvite() {
    const code = pendingInvite;
    if (!code || account.mode === 'offline') return undefined;
    const answer = await api.invite(code);
    if (answer.status !== 200 && answer.status !== 404) return undefined;
    const preview = answer.status === 200 ? answer.body?.team ?? null : null;
    let state = inviteState({ account, preview });
    let signedIn = false;
    for (;;) {
      const choice = await showInviteCard(uiRoot, {
        team: preview,
        state,
        myTeam: account.me?.team ?? null,
        maxMembers: account.me?.settings?.maxTeamMembers ?? config.teams.maxMembers,
        teams: config.teams,
      });
      if (choice === 'login') {
        if (await openAccountCard()) signedIn = true;
        state = inviteState({ account, preview });
        if (state !== 'join') continue;
      } else if (choice !== 'join') {
        break;
      }
      const outcome = await joinWithCode(code);
      if (outcome === 'joined') return signedIn ? 'joined' : undefined;
      if (outcome === 'offline') return undefined;
      state = outcome;
    }
    clearPendingInvite();
    return undefined;
  }

  // The How to play screen (revision 8a, src/ui/how-to-play.js) in one of its four states; the
  // player line shows for a logged-in player in a team, nothing for a practice dive. extra: the
  // first-run state's progress and closedLine.
  function howToPlay(state, extra = {}) {
    const { player, team } = account.mode === 'in' ? (account.me ?? {}) : {};
    return showHowToPlay(uiRoot, { state, player: player ?? null, team: team ?? null, config, ...extra });
  }

  // START DIVE from the title: an account and a team when they are missing (readyToDive), How to
  // play before the first dive only (onboarding decision 4), then the intro and the dive. The flow
  // goes to `howto` first in every case, because `title` has no `intro` event. Resolves true once
  // the dive has begun, false when the player backed out (the flow is back on the menu).
  // markedAtStart: the mark as it was before an invite's account marked the browser (default: now).
  async function diveFromTitle({ markedAtStart = marked } = {}) {
    // Read before readyToDive, whose refresh may mark the browser (P10).
    const showHowTo = howToPlayFirst({ marked: markedAtStart });
    applyFlow(sendFlow(flow, 'howto'));
    // The intro loads while the player picks a team and reads How to play (spec 4.2).
    if (!introVideo) introVideo = preloadIntro(config.intro);
    if (!(await readyToDive()) || (showHowTo && (await howToPlay('first-dive')) !== 'dive')) {
      applyFlow(sendFlow(flow, 'menu'));
      return false;
    }
    await introThenRun();
    return true;
  }

  // Title screen. START DIVE goes through diveFromTitle (How to play before the first dive only,
  // onboarding decision 4); Back or Escape there returns to the menu (Plan 4e decision 3). How to
  // play from the menu shows the same screen:
  // logged in, its Dive in starts a dive as Start does (revision 8a, Enrique 2026-10-05); logged
  // out, its Log in opens the Account card and comes back to the menu. Start asks for an account and a team first when they are missing (Plan 4);
  // Back there returns to the title. "Not you? Log out" ends the session and shows the title again;
  // the guest console's Log in and Register (Plan 4f) open the Account card on that tab and come
  // back to the title. The title opens at once with what the game knows and shows the fresh
  // account when `me` answers (src/ui/title-screen.js). A pending ?join= code shows the invite card
  // first (runInvite).
  // noticeReady (partial dives): a promise of the line for the dive just left, shown when the
  // server answers its finish; only the first title of this call shows it.
  // accountReady: the load's first `me` answer (begin), standing in for this call's first ask, so a
  // load asks for `me` once; later titles (Main menu and so on) ask again.
  async function openTitle({ noticeReady = null, accountReady = null } = {}) {
    let firstReady = accountReady;
    // A pending invite runs once per call, before the title, so the title opens with the account
    // the card left (the title shows what accountReady resolves). runInvite asks `me` again
    // whenever it changed the account, so the first title then shows the account as it stands.
    if (pendingInvite) {
      await (firstReady ?? refreshAccount());
      // An invitee who just made or logged into an account goes on to How to play (first run),
      // the intro and the dive with no title between (decision 6); a back-out falls through.
      const markedAtStart = marked;
      if ((await runInvite()) === 'joined' && (await diveFromTitle({ markedAtStart }))) return;
      if (firstReady) firstReady = Promise.resolve(account);
    }
    for (;;) {
      const ready = firstReady ?? refreshAccount();
      firstReady = null;
      const choice = await showTitleScreen(uiRoot, {
        artUrl: config.brand.gameLogo,
        logoUrl: config.brand.gdmLogoWhite,
        endorseUrl: config.brand.syngentaLogo,
        reducedMotion,
        notice: titleNotice,
        account,
        accountReady: ready,
        noticeReady,
        greeting: SEASON_COPY[config.seasonal?.name]?.greeting ? () => SEASON_COPY[config.seasonal.name].greeting : null,
        board: { load: (view) => api.leaderboard(view) },
        language: { current: language, onPick: changeLanguage },
        config,
      });
      titleNotice = null;
      noticeReady = null;
      await ready;
      if (choice === 'leaderboard') {
        await openLeaderboard();
        continue;
      }
      if (choice === 'log-out') {
        await logOut();
        continue;
      }
      if (choice === 'login' || choice === 'register') {
        await openAccountCard(choice);
        continue;
      }
      if (choice === 'start') {
        if (await diveFromTitle()) return;
        continue;
      }
      applyFlow(sendFlow(flow, 'howto'));
      const pick = await howToPlay(account.mode === 'out' ? 'menu-out' : 'menu-in');
      if (pick === 'login') await openAccountCard(pick);
      if (pick === 'dive') {
        if (!introVideo) introVideo = preloadIntro(config.intro);
        if (await readyToDive()) {
          await introThenRun();
          return;
        }
      }
      applyFlow(sendFlow(flow, 'menu'));
    }
  }

  // The first screen after the loading screen (onboarding spec 4.1). A browser whose kept `me` holds
  // a player with a team opens the title at once, before `me` answers; any other waits for the
  // first answer, and firstRunStart picks the title or the first run (step 1, or step 3 for a
  // logged-in player with no team).
  async function begin(firstAnswer) {
    if (opensTitleAtOnce(bootMe)) return openTitle({ accountReady: firstAnswer });
    await firstAnswer;
    const path = firstRunStart({ mode: account.mode, hasTeam: Boolean(account.me?.team), marked, heldPlayer });
    if (path === 'title') return openTitle({ accountReady: firstAnswer });
    return runFirstRun(path);
  }

  // The first run (onboarding spec 4.2 and 4.3): Welcome, You and Team in one full-screen layer
  // over the live tank (src/ui/first-run.js) while the flow stays on the title, then How it works
  // (How to play's first-run state, step 4) and the first dive. path: 'welcome' or 'team'. The
  // rules for each turn are in src/game/first-run.js. A pending ?join= code: step 1 names the team
  // for a guest, and the join follows the account at once (step 3 skipped, decision 6).
  async function runFirstRun(path) {
    const markedAtStart = marked;
    let note = null;
    let step = path;
    // The invite's preview (its team, or null) and whether the code names no team (a 404).
    let preview = null;
    let inviteGone = false;
    let invited = null;
    if (path === 'team' && pendingInvite) {
      // A logged-in player with no team: the invite card in its join state first.
      await runInvite();
      if (account.me?.team) step = afterTeam({ marked: markedAtStart });
    } else if (path === 'welcome' && pendingInvite) {
      const answer = await api.invite(pendingInvite);
      if (answer.status === 200) preview = answer.body?.team ?? null;
      else if (answer.status === 404) inviteGone = true;
      if (preview && inviteState({ account, preview }) === 'login') invited = preview;
    }
    // Made after the invite card, so no empty panel waits under it. A language change keeps the
    // shell open on its step and flips the card (Task 11b).
    const shell = createFirstRunShell(uiRoot, { reducedMotion, flipMs: config.languages.flipMs });
    let view = 'register';
    let draft = null;
    for (;;) {
      if (step === 'welcome') {
        const picked = await showWelcome(shell, { current: language, languages: config.languages, invited, config, onLanguage: changeLanguage });
        view = picked.action === 'login' ? 'login' : 'register';
        step = 'you';
        continue;
      }
      if (step === 'you') {
        const result = await showYou(shell, { api, config, supportEmail: account.me?.support?.email ?? null, view, draft });
        if (result.back) {
          draft = result.draft;
          step = 'welcome';
          continue;
        }
        await refreshAccount();
        const invite = pendingInvite ? (inviteGone ? 'unknown' : preview ? inviteState({ account, preview }) : null) : null;
        const next = afterAccount({ hasTeam: Boolean(account.me?.team), invite });
        if (next === 'join') {
          const joined = afterJoin(await joinWithCode(pendingInvite), { markedAtStart });
          note = joined.note;
          step = joined.next;
        } else if (next === 'team') {
          note = teamNote(invite);
          // A code that is gone or refused is used up; one whose preview failed for the network
          // stays for a later title.
          if (invite === 'unknown' || invite === 'full') clearPendingInvite();
          step = 'team';
        } else {
          // 'title': a Log in that found a team. 'invite-card': the title's prelude shows the
          // invite card (in-team or member) with the code still pending.
          step = 'title';
        }
        continue;
      }
      if (step === 'team') {
        const result = await showTeamStep(shell, {
          api,
          teams: config.teams,
          maxMembers: account.me?.settings?.maxTeamMembers ?? config.teams.maxMembers,
          note,
        });
        if (result.back) {
          step = 'title';
          continue;
        }
        await refreshAccount();
        step = afterTeam({ marked: markedAtStart });
        continue;
      }
      shell.close();
      if (step === 'howto') return firstRunHowTo();
      return openTitle();
    }
  }

  // Step 4, How it works: How to play in its first-run state with the progress line. Its Start my
  // first dive plays the intro and the dive (beginDive marks the browser). Outside the open window
  // (an admin keeps Start, as on the title) the title's opens on or closed on line and Go to the
  // menu; Back and Escape go to the menu too, and the browser is marked either way.
  async function firstRunHowTo() {
    // The intro loads while the player reads the screen (P25).
    if (!introVideo) introVideo = preloadIntro(config.intro);
    applyFlow(sendFlow(flow, 'howto'));
    const view = titleView(account);
    const closedLine = view.startEnabled ? null : view.window === 'before' ? opensOnLine(view.windowDate) : closedOnLine(view.windowDate);
    const choice = await howToPlay('first-run', {
      // Every step before 4 is drawn done, step 3 too when an invite skipped it.
      progress: { step: FIRST_RUN_STEPS.howto, total: FIRST_RUN_STEPS.total },
      closedLine,
    });
    if (choice === 'dive') {
      await introThenRun();
      return;
    }
    markFirstRun();
    applyFlow(sendFlow(flow, 'menu'));
    await openTitle();
  }

  // The sub reached a quiz balloon (Plan 4d spec 4): a live one opens the card over the frozen
  // tank, a closed one (the bonus dive) only says so in a toast, a husk never gets here.
  function reachBalloon(id) {
    const state = balloonState(quiz, id, run);
    if (state === 'closed') {
      hud.showToast(QUIZ_COPY.closed, 'notice');
      return;
    }
    if (state !== 'live') return;
    withTankFrozen(() => runQuiz(id)).catch((error) => console.error('quiz: card failed', error));
  }

  // The quiz card (Plan 4d spec 5): one question after another from the balloon's queue until the
  // player goes back or the balloon runs out. A question shown is spent, right or wrong, so this
  // dive never asks it again; Escape before a choice spends nothing. The server checks every
  // answer (decision 4): the choice goes straight to the events endpoint (never queued, a late
  // result would score a question the player no longer sees), and a practice dive or an
  // unreachable board shows a line instead of a result and scores nothing.
  async function runQuiz(id) {
    const pool = account.me?.quiz ?? [];
    const card = showQuizCard(uiRoot, { balloon: id });
    try {
      for (;;) {
        const questionId = nextQuestion(quiz, id);
        const question = pool.find((candidate) => candidate.id === questionId);
        if (!question) break;
        const total = questionCount(quiz, id);
        const number = total - quiz.balloons[id].queue.length + 1;
        const choice = await card.ask({ number, total, body: question.body, options: question.options });
        if (choice === null) break;
        quiz = spendQuestion(quiz, id, questionId);
        card.setWaiting(true);
        const runId = dive ? await dive.started : null;
        if (!runId) {
          card.showResult({ note: QUIZ_COPY.practice });
        } else {
          const answer = await api.sendEvent(runId, { type: 'answer', questionId, choice });
          if (answer.status === 200 && answer.body?.ok) {
            card.showResult({ correct: answer.body.correct, answer: answer.body.answer, points: config.scoring.quizCorrect });
            if (answer.body.correct) {
              run = recordQuizCorrect(run);
              refreshScore();
              hud.showToast(pointsToast(config.scoring.quizCorrect, QUIZ_TOAST), 'quiz');
            }
          } else {
            card.showResult({ note: QUIZ_COPY.offline });
          }
        }
        const last = nextQuestion(quiz, id) === null;
        const next = await card.showNext({ last });
        if (last || next === 'back') break;
      }
    } finally {
      card.close();
      // An emptied balloon deflates as the card closes.
      syncBalloons();
    }
  }

  // Freezes the tank (no movement, no triggers) while a video or card is open.
  async function withTankFrozen(task) {
    applyFlow(sendFlow(flow, 'freeze'));
    input.clear();
    try {
      return await task();
    } finally {
      applyFlow(sendFlow(flow, 'resume'));
    }
  }

  // The thank-you board (spec 6): the card opens only while the pill shows in a live dive. The
  // prompt disarms until the sub has left and come back, and the tank is frozen under the card.
  function openThanks() {
    if (!boardPromptVisible({ flow, mode: account.mode, showing: thanksPrompt.visible() })) return Promise.resolve();
    boardPrompt = disarmBoardPrompt(boardPrompt);
    thanksPrompt.hide();
    document.activeElement?.blur?.();
    return withTankFrozen(() => showThanksCard(uiRoot, { load: api.thanks, send: api.sendThanks }))
      .catch((error) => console.error('thanks: card failed', error))
      .finally(() => document.activeElement?.blur?.());
  }

  // The wall (Task 6b): every note full screen. It does not disarm the prompt (ruling R6), so the
  // pill is back beside the board the moment the wall closes and the player can write after reading.
  function openThanksWall() {
    if (!boardPromptVisible({ flow, mode: account.mode, showing: thanksPrompt.visible() })) return Promise.resolve();
    thanksPrompt.hide();
    document.activeElement?.blur?.();
    return withTankFrozen(() => showThanksWall(uiRoot, { load: api.thanks }))
      .catch((error) => console.error('thanks: wall failed', error))
      .finally(() => document.activeElement?.blur?.());
  }

  async function playPiece(id) {
    const piece = config.pieces.find((p) => p.id === id);
    const timing = transitionTiming(config.transition, reducedMotion);
    // The tank eases to a stop while the canvas dims; then the video fades and scales in.
    applyFlow(sendFlow(flow, 'freeze', timing.tankStopSec));
    input.clear();
    await dim.show(timing.tankStopSec * 1000);
    // The sound drops to a whisper under the team video.
    sound.duck();
    const result = await openVideoModal({
      root: uiRoot,
      src: piece.video,
      title: piece.team,
      transition: timing.modal,
      color: hexColor(piece.color),
      reducedMotion,
      celebration: config.videoModal,
    });
    sound.unduck();
    if (result === 'ended') {
      run = completePiece(run, id);
      pieceModels.markFound(id);
      bloom = startBloom(bloom, piece.zone);
      hud.setFound(run.found);
      refreshScore();
      hud.showToast(pointsToast(config.scoring.video, piece.team), 'piece');
      report(dive, { type: 'video', piece: id });
    }
    // The video has faded out: lift the dim while the tank eases back up to speed.
    dim.hide(timing.dimLiftSec * 1000);
    applyFlow(sendFlow(flow, 'resume', timing.dimLiftSec));
    if (run.finished) await finishRun();
  }

  // Sends the finish for the counts as they are now: once when the last piece is found, and again
  // from a bonus dive (Plan 4c) when the diver surfaces, leaves for the title or closes the tab.
  // The same counts are never sent twice; the server keeps the higher score (spec 6).
  function sendFinish() {
    const breakdown = finishBreakdown(run.counts);
    const key = JSON.stringify(breakdown);
    if (sentFinish?.key === key) {
      if (dive?.runId) dropCheckpoint(storage, checkpointKey, dive.runId);
      return;
    }
    sentFinish = { key, score: scoreRun(run.counts, config) };
    // The card shows "Saving" until this finish's own answer arrives.
    if (dive) dive.result = null;
    // The queue holds the finish from here (it writes localStorage first): no checkpoint needed.
    if (dive?.runId) dropCheckpoint(storage, checkpointKey, dive.runId);
    report(dive, { type: 'finish', score: sentFinish.score, breakdown });
  }

  // Partial dives (Enrique, 2026-12-11, docs/plans/partial-dive-points.md): Restart, Main menu and
  // a closed tab save an open dive's points with a finish for the counts as they are; the server
  // ranks it by its score like any dive. A practice dive or one at 0 points sends nothing.
  // Returns a promise of the notice line for the title (the finish's rank, or null), or null when
  // nothing was sent.
  function leaveDive() {
    if (!dive || dive.mode === 'practice' || !savesOnLeave(run, scoreRun(run.counts, config))) return null;
    const key = JSON.stringify(finishBreakdown(run.counts));
    // Counts already sent (a bonus dive that scored nothing since): nothing new to wait for.
    if (sentFinish?.key === key) {
      sendFinish();
      return null;
    }
    const notice = new Promise((resolve) => {
      leaving = { dive, key, resolve };
    });
    sendFinish();
    return notice;
  }

  // After the last video: let its zone bloom, then open the End card over the stopped tank. From a
  // bonus dive (Surface and save) the card opens at once with the new score. Keep diving resumes
  // the same dive; Play again restarts the run; Main menu returns to the title.
  async function finishRun() {
    // The finish goes at once (the server measures the run up to here); the card shows its answer.
    const fromBonus = run.bonus;
    sendFinish();
    if (!fromBonus) await delay(config.bloom.durationSec * 1000);
    applyFlow(sendFlow(flow, 'end'));
    // The celebration covers the whole screen: no HUD under it (spec 4.1).
    hud.setVisible(false);
    const logos = [
      { src: config.brand.syngentaLogo, alt: TITLE_COPY.syngentaLogoAlt },
      { src: config.brand.gdmLogoWhite, alt: TITLE_COPY.gdmLogoAlt },
    ];
    let choice;
    let countUp = !fromBonus;
    do {
      const card = endCard(run.counts, sentFinish.score, config.scoring, { bonus: fromBonus });
      endScreen = showEndCard(
        uiRoot,
        {
          ...card,
          buttons: card.buttons.map((button) => (button.id === 'share' ? { ...button, icon: LINK_ICON } : button)),
          pieces: config.pieces.map((piece) => ({ id: piece.id, color: piece.color })),
          logos,
          countUp,
        },
        { reducedMotion, onAction: (id) => id === 'share' && shareDive() },
      );
      countUp = false;
      showEndStatus(dive);
      // Leaderboard opens the boards and comes back to this card.
      choice = await endScreen.choice;
      if (choice === 'leaderboard') await openLeaderboard();
    } while (choice === 'leaderboard');
    endScreen = null;
    if (choice === 'keep') {
      startBonus();
      return;
    }
    reset();
    if (choice === 'menu') {
      applyFlow(sendFlow(flow, 'menu'));
      openTitle();
    } else {
      startRun();
    }
  }

  // Keep diving (Plan 4c spec 5): the same dive goes on with its score; only pests count from here,
  // and every swarm comes back on its regrow timer. No reset, no new server run.
  function startBonus() {
    run = beginBonus(run);
    pests = reviveSwarms(pests);
    hud.setBonus(true);
    // The quiz is closed in a bonus dive (Plan 4d): the balloons dim.
    syncBalloons();
    input.clear();
    document.activeElement?.blur?.();
    applyFlow(sendFlow(flow, 'play'));
  }

  function update(dt) {
    flow = stepFlow(flow, dt);
    const worldStep = worldDt(flow, dt);
    time += worldStep;
    // The automatic switch samples the real frame time while the player drives (Plan 4b).
    // A hidden or throttled tab never contributes a frame or decides.
    if (sampler && acceptsInput(flow) && document.visibilityState === 'visible' && sampler.add(dt) === 'low') {
      applyDetail('low');
      hud.showToast(LOW_DETAIL_TOAST, 'notice');
    }
    let axes = STILL;
    let impact = 0;

    if (isAttract(flow)) {
      cam = titleCameraPose(reducedMotion ? 0 : time, config.sub.spawn, config.titleCamera);
    } else {
      // While frozen the sub coasts to a stop with the tank instead of reading the keys.
      if (acceptsInput(flow)) axes = input.axes();
      sub = stepSub(sub, axes, worldStep, config);
      const resolved = resolveSubCollisions(sub, environment.colliders, config.collision);
      // resolveSubCollisions only returns position, velocity and yaw: keep the rest of the
      // sub state (yawRate) across the reconstruction so the turn ramp does not reset every frame.
      sub = { ...sub, ...resolved.state, position: clampToTank(resolved.state.position, config.tank, config.floor) };
      impact = resolved.impact;
      orbit = stepOrbit(orbit, acceptsInput(flow) ? input.takeDrag() : NO_DRAG, worldStep, config.camera);
      cam = stepCamera(cam, sub, orbit, worldStep, config);
      if (acceptsInput(flow)) {
        // The Bridge console (Plan 4f): the sonar follows the sub; the comms line runs on the
        // tank's clock, an event for config.comms.holdSec, then the default line for this dive.
        hud.setSonar(sub, time);
        const commsStep = stepComms(comms, time, config.comms.holdSec);
        comms = commsStep.state;
        const view = diveView();
        hud.setComms(commsStep.show ? { kind: 'event', event: commsStep.show } : defaultComms({ guest: view.state === 'guest', mode: dive?.mode ?? 'starting' }, view.team));
        const check = checkTriggers(triggers, config.pieces, run.found, sub.position, config.pieceTrigger);
        triggers = check.state;
        if (check.touched !== null) playPiece(check.touched);
        // A quiz balloon (Plan 4d): the husks no longer react; the rest open the card or say the
        // quiz is closed.
        const husks = config.quiz.balloons.filter((balloon) => balloonState(quiz, balloon.id, run) === 'empty').map((balloon) => balloon.id);
        const reached = checkBalloons(balloonTriggers, config.quiz.balloons, husks, sub.position, { radius: config.quiz.triggerRadius, rearmFactor: config.quiz.rearmFactor });
        balloonTriggers = reached.state;
        if (reached.touched !== null) reachBalloon(reached.touched);
        // The thank-you board: the Write pill shows within reach of it, for a signed-in player.
        // The flow is read here, after any piece or balloon freeze earlier in this frame.
        if (account.mode === 'in') boardPrompt = stepBoardPrompt(boardPrompt, sub.position, config.thankBoard);
        if (boardPromptVisible({ flow, mode: account.mode, showing: boardPrompt.showing })) thanksPrompt.show();
        else thanksPrompt.hide();
        // A Golden Egg counts the moment the sub reaches it.
        const egg = checkEggs(run.foundEggs, config.eggs, sub.position, config.eggTrigger);
        const withEgg = egg !== null ? completeEgg(run, egg) : run;
        // An egg counts once, and only while the run is open: in a bonus dive (Plan 4c decision 1)
        // completeEgg refuses it, and the egg stays in the tank with no toast.
        if (withEgg !== run) {
          run = withEgg;
          eggModels.markFound(egg);
          hud.setEggs(run.foundEggs.length);
          refreshScore();
          hud.showToast(pointsToast(config.scoring.goldenEgg, EGG_TOAST), 'egg');
        }
        // A ring counts the moment the sub reaches it, on the tank's time: within
        // config.rings.chainSec of the ring before, it is a chain ring (Plan 4b).
        const ring = checkRings(run.passedRings, RINGS, sub.position, config.rings.passRadius);
        const passed = ring ? ringPass(run, ring, time, config) : null;
        if (passed) {
          run = passed.run;
          ringModels.markPassed(ring.id, time);
          refreshScore();
          hud.showToast(pointsToast(passed.points, passed.chain ? CHAIN_TOAST : RING_TOAST), passed.chain ? 'chain' : 'ring');
        }
        // Space held fires every frame; fireTorpedo itself enforces the cooldown and the pool
        // cap, so holding it reads as one torpedo every config.torpedoes.cooldown seconds.
        if (axes.fire) {
          torpedoes = fireTorpedo(torpedoes, sub, livePests(pests), config.torpedoes).state;
        }
      }
      // The crew radio's schedule runs on the tank's seconds and only while the player drives.
      const noteStep = stepNotes(noteSchedule, worldStep, {
        playing: acceptsInput(flow),
        open: radio.isOpen(),
        timed: diveNotes.timed,
        alerts: diveNotes.alerts,
        triggered: acceptsInput(flow)
          ? alertTriggers(sub.position, pests.swarms, run.finished ? [] : unfoundEggPositions(), config, jellyPoses(time, config.jellyfish).map((jelly) => jelly.position))
          : [],
        notes: config.notes,
      });
      noteSchedule = noteStep.state;
      if (noteStep.show) radio.showNote(noteStep.show);
    }

    // Nothing in the world steps while the tank is stopped (frozen or ended).
    if (worldStep > 0) {
      const pestStep = stepPests(pests, worldStep, {
        sub: acceptsInput(flow) ? sub : null,
        // In a bonus dive the swarms guard the found pieces again (Plan 4c).
        foundIds: run.bonus ? [] : run.found,
        colliders: environment.colliders,
        pests: config.pests,
        collision: config.collision,
        rng: pestRng,
        tank: config.tank,
        floor: config.floor,
      });
      pests = pestStep.state;
      if (pestStep.touches.length > 0) {
        const bumped = bumpSub(sub, pestStep.touches, config.pests);
        sub = bumped.sub;
        impact = Math.max(impact, bumped.impact);
        run = recordPestTouch(run, pestStep.touches.length);
        refreshScore();
        hud.showToast(pointsToast(config.scoring.pestTouch * pestStep.touches.length), 'loss');
      }

      const torpedoStep = stepTorpedoes(torpedoes, worldStep, {
        pests: livePests(pests),
        colliders: environment.colliders,
        tank: config.tank,
        floor: config.floor,
        torpedoes: config.torpedoes,
      });
      torpedoes = torpedoStep.state;
      for (const hit of torpedoStep.hits) {
        pests = removePest(pests, hit.pestId);
        pestModels.burst(hit.position);
      }
      if (torpedoStep.hits.length > 0) {
        run = recordPestHit(run, torpedoStep.hits.length);
        refreshScore();
        // P29: the toast shows the frame's total, so two pops in one frame read "+100".
        hud.showToast(pointsToast(config.scoring.pestHit * torpedoStep.hits.length));
      }

      bloom = stepBloom(bloom, worldStep, config.bloom.durationSec);
      schools = schools.map((school, index) =>
        stepSchool(school, worldStep, config.schooling, {
          tank: config.tank,
          floor: config.floor,
          threat: sub.position,
          rng: schoolRngs[index],
        }),
      );
    }

    applyBloom();
    pestModels.update(visiblePests(pests), time, worldStep);
    torpedoModels.update(torpedoes.list, worldStep);
    subModel.update(sub, axes, worldStep, impact);
    pieceModels.update(time);
    eggModels.update(time, worldStep);
    manta.update(time);
    ringModels.update(time);
    turtle.update(time);
    jellyfish.update(time);
    quizBalloons.update(time, worldStep);
    environment.update(time, worldStep);
    schools.forEach((school, index) => schoolMeshes[index].update(school, time));
  }

  function render(dt) {
    camera.position.set(cam.position.x, cam.position.y, cam.position.z);
    camera.lookAt(cam.target.x, cam.target.y, cam.target.z);
    renderer.render(scene, camera);
    onFrame(dt, renderer.info.render);
  }

  const loop = createLoop({ update, render });

  input.onPress('Escape', () => {
    // An open note closes first; the next press pauses.
    if (radio.isOpen()) {
      radio.hide();
      return;
    }
    // Pausing is possible while the dive is open: before the finish, and again in a bonus dive
    // (Plan 4c), whose Pause card has Surface and save instead of Restart and no Stop confirmation
    // (the score is already on the board).
    if (acceptsInput(flow) && scoresPests(run)) {
      const pauseCard = run.bonus ? BONUS_PAUSE_CARD : PAUSE_CARD;
      withTankFrozen(async () => {
        let choice;
        do {
          choice = await showCard(uiRoot, { ...pauseCard, buttons: [...pauseCard.buttons, detailButton(detail)], figure: controlsFigure() }, { closeOnEscape: true });
          // Plan 4b: the toggle flips the level, remembers it (the sampler no longer decides) and
          // shows the card again with the new label.
          if (choice === 'detail') {
            applyDetail(detail === 'low' ? 'high' : 'low');
            saveDetail(storage, config.detail.storageKey, detail);
            sampler = null;
            choice = null;
          }
          if (!run.bonus && (choice === 'restart' || choice === 'menu')) {
            // Enrique, 2026-10-01: ask before stopping a dive; "back" and Esc return to the Pause
            // card. Partial dives (2026-12-11): the card says the points are saved.
            const score = scoreRun(run.counts, config);
            const sure = await showCard(uiRoot, confirmStopCard({ score, saved: Boolean(dive) && dive.mode !== 'practice' }), { closeOnEscape: true });
            if (sure !== 'stop') choice = null;
          }
        } while (choice === null);
        if (choice === 'restart') {
          leaveDive();
          reset();
          hud.startHintTimer();
          beginDive();
        } else if (choice === 'menu') {
          const noticeReady = leaveDive();
          reset();
          applyFlow(sendFlow(flow, 'menu'));
          openTitle({ noticeReady });
        }
        return choice;
      }).then((choice) => (
        // Surface and save: the tank is back to playing for this frame only; finishRun stops it
        // again at once (no bloom wait from a bonus dive) and shows the End card with the new score.
        choice === 'surface' ? finishRun() : undefined
      )).catch((error) => console.error('pause: surface failed', error));
    }
  });
  // Enter opens the thank-you card while the pill shows (ruling R2): preventDefault keeps the
  // opening keypress out of the card's text box. input.onPress hands its callback the event.
  const onEnter = (event) => {
    if (!acceptsInput(flow) || !thanksPrompt.visible()) return;
    event.preventDefault();
    openThanks();
  };
  input.onPress('Enter', onEnter);
  input.onPress('NumpadEnter', onEnter);
  input.onPress('KeyR', (event) => {
    if (!acceptsInput(flow) || !thanksPrompt.visible()) return;
    event.preventDefault();
    openThanksWall();
  });
  input.onPress('KeyH', () => { if (acceptsInput(flow)) hud.toggleHint(); });
  // M moves the sound to its next mode on every screen, once the button is there (Plan 4i).
  input.onPress('KeyM', () => soundButton?.cycle());

  reset();

  return {
    // titleAfter: the title screen waits for it (main.js passes the loading screen's fade).
    start({ titleAfter = Promise.resolve() } = {}) {
      applyFlow(flow);
      loop.start();
      // Events an earlier visit could not send go now (Plan 3). Then a ping every
      // config.net.pingSec while the tab is visible and the dive's run is still open (the server
      // refuses pings once the run is finished, bonus dive included; the second finish moves its
      // last_seen_at instead).
      // Partial dives: a dive an earlier visit left with no exit goes out as its finish first.
      sendStaleCheckpoints();
      reporter.resume();
      // The first `me` answer is asked for at once: it decides between the title and the first run.
      const firstAnswer = refreshAccount();
      setInterval(() => {
        if (document.visibilityState === 'visible' && dive?.runId && !run.finished) reporter.ping(dive.runId);
      }, config.net.pingSec * 1000);
      // The checkpoint heartbeat (visible or not, so a tab in the background is not taken for a
      // dead one): this dive's entry stays fresh, and another tab's dead dive goes out.
      setInterval(() => {
        keepCheckpoint();
        sendStaleCheckpoints();
      }, config.net.pingSec * 1000);
      // The comms poll (Plan 4f): the team's recent dives for the console while the player drives.
      setInterval(() => {
        if (document.visibilityState === 'visible' && acceptsInput(flow)) pollComms();
      }, config.comms.pollSec * 1000);
      // A tab closed or left during an open dive sends its finish on the way out (Plan 4c spec 5.4
      // for the bonus dive; partial dives, 2026-12-11, for any open dive): the queue saves it to
      // localStorage first, the fetch asks to outlive the page (keepalive), and what does not get
      // through goes on the next load through reporter.resume().
      window.addEventListener('pagehide', () => {
        if (dive?.runId) leaveDive();
      });
      // A tab back from sleep or the background refreshes its checkpoint at once, so a tab loaded
      // meanwhile does not take its live dive for a dead one before the next heartbeat.
      document.addEventListener('visibilitychange', () => {
        if (document.visibilityState === 'visible') keepCheckpoint();
      });
      titleAfter.then(() => {
        // The projector's highlights (about 0.9 MB) load as the title appears, so the screen in
        // zone 5 shows the photos from the first look, near or far.
        environment.projector?.load();
        // The sound button and the sound arrive with the title screen. The browser may hold the
        // sound until the first key press or click; the player shell waits for it.
        soundButton = createSoundButton(uiRoot, {
          audio: config.audio,
          isPlaying: () => sound.playing(),
          onChange: (mode) => {
            sound.setMode(mode);
            introHandle?.setMuted(isSilent(mode));
          },
        });
        sound.setMode(soundButton.mode());
        sound.start();
        begin(firstAnswer).catch((error) => console.error('first run: failed', error));
      });
    },
    renderOnce: () => render(0),
  };
}
