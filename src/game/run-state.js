// Which pieces the player has completed in this run, which Golden Eggs they found, which rings they
// passed and when the last one was, and the counts the score is made of (videos watched to the
// end, pests hit, pest touches, Golden Eggs, rings, chain rings, right quiz answers). Pure: returns new objects. The
// run finishes with the pieces; the eggs and the rings are a bonus. After the finish the player may
// keep diving (Plan 4c): beginBonus opens the counts for pests again, and only for pests.

export function createRunState(pieceIds, eggIds = []) {
  return {
    pieceIds: [...pieceIds],
    eggIds: [...eggIds],
    found: [],
    foundEggs: [],
    passedRings: [],
    // The tank time of the last ring passed, or null before the first (Plan 4b).
    lastRingAt: null,
    finished: false,
    // Plan 4c: true once the player chose Keep diving on the End card. Pests score again; eggs
    // and rings stay as they were at the finish.
    bonus: false,
    counts: { videos: 0, pestHits: 0, pestTouches: 0, eggs: 0, rings: 0, chainRings: 0, quizCorrect: 0 },
  };
}

export function completePiece(run, id) {
  if (!run.pieceIds.includes(id) || run.found.includes(id)) return run;
  const found = [...run.found, id];
  return {
    ...run,
    found,
    finished: found.length === run.pieceIds.length,
    counts: { ...run.counts, videos: run.counts.videos + 1 },
  };
}

// A run's counts freeze the moment it finishes (the last piece found): the End card is sent that
// instant, and nothing after (a pest hit, a pest touch, an egg, a ring) may change what it shows.
// Keep diving (Plan 4c) reopens the pest counts only: beginBonus marks the run, and from then on
// hits and touches count again while eggs and rings stay frozen (spec 5.1, decision 1).
export function beginBonus(run) {
  if (!run.finished || run.bonus) return run;
  return { ...run, bonus: true };
}

// Whether pests score now: during the dive, and again in the bonus dive.
export function scoresPests(run) {
  return !run.finished || run.bonus;
}

// Partial dives (Enrique, 2026-12-11, docs/plans/partial-dive-points.md): leaving a dive (Restart,
// Main menu, a closed tab) saves its points when the dive is still open (before the finish, or a
// bonus dive) and has scored. A dive left at 0 points sends nothing, so no 0-point row reaches the
// board. score: scoreRun over run.counts.
export function savesOnLeave(run, score) {
  return scoresPests(run) && score > 0;
}

// The finish event's breakdown: the counts without videos (the server counts its own video events).
export function finishBreakdown(counts) {
  const { pestHits, pestTouches, eggs, rings, chainRings, quizCorrect } = counts;
  return { pestHits, pestTouches, eggs, rings, chainRings, quizCorrect };
}

export function recordPestHit(run, count = 1) {
  if (!scoresPests(run) || count <= 0) return run;
  return { ...run, counts: { ...run.counts, pestHits: run.counts.pestHits + count } };
}

export function recordPestTouch(run, count = 1) {
  if (!scoresPests(run) || count <= 0) return run;
  return { ...run, counts: { ...run.counts, pestTouches: run.counts.pestTouches + count } };
}

export function completeEgg(run, id) {
  if (run.finished || !run.eggIds.includes(id) || run.foundEggs.includes(id)) return run;
  return { ...run, foundEggs: [...run.foundEggs, id], counts: { ...run.counts, eggs: run.counts.eggs + 1 } };
}

// A right quiz answer (Plan 4d): one more while the run is open. A finished run refuses it as it
// refuses eggs and rings; in a bonus dive the quiz is closed (src/game/quiz.js, balloonState), so
// the card never opens and nothing calls this.
export function recordQuizCorrect(run) {
  if (run.finished) return run;
  return { ...run, counts: { ...run.counts, quizCorrect: run.counts.quizCorrect + 1 } };
}

// A ring passed at `time` (the tank's seconds, so a video or the pause card neither breaks nor
// stretches a chain). Every ring counts in counts.rings; one passed within config.rings.chainSec of
// the ring before it counts in counts.chainRings too, so chainRings stays at most rings - 1 (the
// first ring of a run is never a chain ring). A ring already passed, or a run already finished,
// changes nothing.
export function passRing(run, ringId, time, config) {
  if (run.finished || run.passedRings.includes(ringId)) return run;
  const chain = run.lastRingAt !== null && time - run.lastRingAt <= config.rings.chainSec;
  return {
    ...run,
    passedRings: [...run.passedRings, ringId],
    lastRingAt: time,
    counts: { ...run.counts, rings: run.counts.rings + 1, chainRings: run.counts.chainRings + (chain ? 1 : 0) },
  };
}
