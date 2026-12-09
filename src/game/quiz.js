// The quiz balloons' rules (Plan 4d spec 6). Pure: no Three.js, no DOM; every function returns a
// new object or the same one when nothing changes. A dive gets the published questions grouped by
// balloon and shuffled once with the dive's rng; a question shown is spent for that dive, right or
// wrong (spec decision 3); a balloon with none left is empty for the rest of the dive; every balloon
// is closed in a bonus dive (only pests score, Plan 4c decision 1), except a husk, which stays a
// husk. The next dive offers the whole pool again. The trigger works as the pieces' does
// (src/game/pieces.js): a balloon fires once when the sub comes within the radius and arms again
// only after the sub has moved beyond radius x rearmFactor.

// Fisher-Yates with the dive's rng (src/game/scatter.js, mulberry32: a function returning 0 to 1).
function shuffle(list, rng) {
  const out = [...list];
  for (let i = out.length - 1; i > 0; i -= 1) {
    const j = Math.floor(rng() * (i + 1));
    [out[i], out[j]] = [out[j], out[i]];
  }
  return out;
}

// pool: the published questions as `me` carries them, [{ id, balloon, body, options }]; balloons:
// config.quiz.balloons. A question whose balloon is not in the list is dropped.
export function createQuiz(pool, rng, balloons) {
  const grouped = {};
  for (const balloon of balloons) {
    const ids = pool.filter((question) => question.balloon === balloon.id).map((question) => question.id);
    grouped[balloon.id] = { queue: shuffle(ids, rng), asked: [] };
  }
  return { balloons: grouped };
}

// The id of the balloon's next question, or null when it has none left (or no such balloon).
export function nextQuestion(quiz, balloonId) {
  return quiz.balloons[balloonId]?.queue[0] ?? null;
}

// Moves a question from the balloon's queue to its asked list. A question not in the queue (spent
// already, or another balloon's) changes nothing.
export function spendQuestion(quiz, balloonId, questionId) {
  const balloon = quiz.balloons[balloonId];
  if (!balloon || !balloon.queue.includes(questionId)) return quiz;
  const spent = { queue: balloon.queue.filter((id) => id !== questionId), asked: [...balloon.asked, questionId] };
  return { balloons: { ...quiz.balloons, [balloonId]: spent } };
}

// How many questions the balloon holds this dive (asked and still queued), for "Question 3 of 10".
export function questionCount(quiz, balloonId) {
  const balloon = quiz.balloons[balloonId];
  return balloon ? balloon.queue.length + balloon.asked.length : 0;
}

// 'live' (questions left, the card opens), 'empty' (none left this dive, or none published: the
// husk, which stops reacting) or 'closed' (a bonus dive: the balloon dims and only says so).
export function balloonState(quiz, balloonId, run) {
  const balloon = quiz.balloons[balloonId];
  if (!balloon || balloon.queue.length === 0) return 'empty';
  return run.bonus ? 'closed' : 'live';
}

export function createBalloonTriggers(balloons) {
  return { armed: Object.fromEntries(balloons.map((balloon) => [balloon.id, true])) };
}

function distance(a, b) {
  return Math.hypot(a.x - b.x, a.y - b.y, a.z - b.z);
}

// inertIds: the balloons that no longer react (the husks). trigger: { radius, rearmFactor }
// (config.quiz.triggerRadius and config.quiz.rearmFactor). Returns { state, touched }: touched is
// the id of the balloon reached this frame, or null.
export function checkBalloons(state, balloons, inertIds, subPosition, trigger) {
  const armed = { ...state.armed };
  let touched = null;
  for (const balloon of balloons) {
    if (inertIds.includes(balloon.id)) continue;
    const d = distance(subPosition, balloon.position);
    if (!armed[balloon.id] && d > trigger.radius * trigger.rearmFactor) armed[balloon.id] = true;
    if (touched === null && armed[balloon.id] && d <= trigger.radius) {
      touched = balloon.id;
      armed[balloon.id] = false;
    }
  }
  return { state: { armed }, touched };
}
