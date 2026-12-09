// POST /api/runs/:runId/events (Plan 3 note, section 4): one endpoint, four event types.
//   { type: 'ping' }                         200 { ok: true }, last_seen_at moves on
//   { type: 'video', piece }                 200 { ok: true, videosWatched }, once per (run, piece)
//   { type: 'answer', questionId, choice }   200 { ok: true, correct, answer }, once per (run, question):
//     the question is looked up (published or not), the answer event stored, and a second answer to
//     the same question gets the stored result; `answer` is the right option's index (Plan 4d spec 7)
//   { type: 'finish', score, breakdown }     200 { status: 'finished', rank, bestScore, previousRank }
//     breakdown: { pestHits, pestTouches, eggs, rings, chainRings, quizCorrect }, whole numbers,
//     chainRings at most rings (Plan 4b; a finish from an older game without the two ring counts
//     counts 0 of each; one without quizCorrect counts 0 right answers, Plan 4d)
//     previousRank: the player's rank just before this finish counted, null without one (Plan 4c)
//                                            200 { status: 'flagged', reason }
//   404 { error: 'run' }    unknown run
//   409 { error: 'state' }  the run is flagged (a flagged run gets no second chance), or a ping or a
//                           video for a run that is no longer active
//   400 { error: 'event' }  anything else, an answer to an unknown question included
// A finish for a run already finished (Plan 4c spec 6, the bonus dive): the same body, or a score
// at or below the stored one, changes nothing and gets the stored standing; a higher score is
// re-checked against the caps measured to this request's clock and, when it passes, replaces the
// score and the counts while finished_at (the tie-break) stays; when it fails, the first finish
// stands and the run is not flagged.
// The server trusts its own video and answer events and the config, never the game's counts: the
// finish breakdown has no videos field, its quizCorrect is checked against the answer events, and
// flagReason (Enrique's) checks the score against all of them.
import { config } from '../../../shared/config.js';
import { validChoice } from '../../../shared/quiz-rules.js';
import { getPool } from '../../_lib/db.js';
import { HttpError, handle, isUuid, json, readJson } from '../../_lib/http.js';
import { flagReason } from '../../_lib/flag-run.js';
import { standing } from '../../_lib/boards.js';

const PIECE_IDS = config.pieces.map((piece) => piece.id);
const BREAKDOWN = ['pestHits', 'pestTouches', 'eggs', 'rings', 'chainRings', 'quizCorrect'];
// The largest value a Postgres integer column holds.
const INT_MAX = 2147483647;
const isCount = (value) => Number.isInteger(value) && value >= 0 && value <= INT_MAX;

// The run id from the path (/api/runs/<runId>/events), or null. A malformed percent escape in
// the id is not a run id either; decodeURIComponent's URIError becomes null, same as any other
// bad id (isUuid(null) is false, so the caller answers 404 run).
export function runIdFrom(url) {
  const match = new URL(url).pathname.match(/^\/api\/runs\/([^/]+)\/events\/?$/);
  if (!match) return null;
  try {
    return decodeURIComponent(match[1]);
  } catch {
    return null;
  }
}

// The event as the contract describes it, or 400 { error: 'event' }.
export function parseEvent(body, pieceIds = PIECE_IDS) {
  if (body.type === 'ping') return { type: 'ping' };
  if (body.type === 'video' && pieceIds.includes(body.piece)) return { type: 'video', piece: body.piece };
  if (body.type === 'answer' && Number.isInteger(body.questionId) && body.questionId > 0 && validChoice(body.choice)) {
    return { type: 'answer', questionId: body.questionId, choice: body.choice };
  }
  const breakdown = body.breakdown;
  if (body.type === 'finish' && isCount(body.score) && breakdown && typeof breakdown === 'object') {
    const counts = {
      pestHits: breakdown.pestHits,
      pestTouches: breakdown.pestTouches,
      eggs: breakdown.eggs,
      // A tab opened before Plan 4b (or its queued finish) sends no ring counts: none passed.
      rings: breakdown.rings ?? 0,
      chainRings: breakdown.chainRings ?? 0,
      // A tab opened before Plan 4d sends no quiz count: no right answers.
      quizCorrect: breakdown.quizCorrect ?? 0,
    };
    if (BREAKDOWN.every((key) => isCount(counts[key])) && counts.chainRings <= counts.rings) return { type: 'finish', score: body.score, breakdown: counts };
  }
  throw new HttpError(400, 'event');
}

// 404 when the run does not exist, 409 when it is no longer active.
async function refuse(db, runId) {
  const { rowCount } = await db.query('select 1 from runs where id = $1', [runId]);
  throw rowCount === 0 ? new HttpError(404, 'run') : new HttpError(409, 'state');
}

async function touchActive(db, runId) {
  const { rowCount } = await db.query("update runs set last_seen_at = now() where id = $1 and status = 'active'", [runId]);
  if (rowCount === 0) await refuse(db, runId);
}

async function ping(db, runId) {
  await touchActive(db, runId);
  return json({ ok: true });
}

async function video(db, runId, piece) {
  await touchActive(db, runId);
  await db.query('insert into video_events (run_id, piece) values ($1, $2) on conflict do nothing', [runId, piece]);
  const { rows } = await db.query('select count(*)::int as "videosWatched" from video_events where run_id = $1', [runId]);
  return json({ ok: true, videosWatched: rows[0].videosWatched });
}

// A quiz answer (Plan 4d spec 7): the question must exist (published or not: one unpublished
// mid-dive still answers); the event is stored once per (run, question) and the stored row decides
// the result, so a second answer to the same question can neither score again nor change its mind.
async function answer(db, runId, questionId, choice) {
  await touchActive(db, runId);
  const { rows: questions } = await db.query('select correct from questions where id = $1', [questionId]);
  if (questions.length === 0) throw new HttpError(400, 'event');
  const right = questions[0].correct;
  await db.query('insert into answer_events (run_id, question_id, choice, correct) values ($1, $2, $3, $4) on conflict do nothing', [runId, questionId, choice, choice === right]);
  const { rows } = await db.query('select correct from answer_events where run_id = $1 and question_id = $2', [runId, questionId]);
  return json({ ok: true, correct: rows[0].correct, answer: right });
}

const sameFinish = (run, event) =>
  run.score === event.score &&
  run.pest_hits === event.breakdown.pestHits &&
  run.pest_touches === event.breakdown.pestTouches &&
  run.eggs === event.breakdown.eggs &&
  run.rings === event.breakdown.rings &&
  run.chain_rings === event.breakdown.chainRings &&
  run.quiz_correct === event.breakdown.quizCorrect;

// Checks and stores the finish in one transaction, the run row locked, so two finishes for one run
// (a resend racing the first) never both count. A finish for a finished run (Plan 4c) is the bonus
// dive's higher score, or nothing.
async function finish(pool, runId, event) {
  const client = await pool.connect();
  let outcome;
  try {
    await client.query('begin');
    const { rows } = await client.query(
      `select player_id, status, started_at, score, pest_hits, pest_touches, eggs, rings, chain_rings, quiz_correct, flag_reason, now() as now
       from runs where id = $1 for update`,
      [runId],
    );
    const run = rows[0];
    if (!run) throw new HttpError(404, 'run');
    if (run.status === 'flagged') {
      if (!sameFinish(run, event)) throw new HttpError(409, 'state');
      outcome = { status: 'flagged', reason: run.flag_reason, playerId: run.player_id };
    } else {
      const previousRank = (await standing(client, run.player_id)).rank;
      const refinish = run.status === 'finished';
      if (refinish && (sameFinish(run, event) || event.score <= run.score)) {
        outcome = { status: 'finished', playerId: run.player_id, previousRank };
      } else {
        const { rows: videos } = await client.query('select piece, completed_at as "completedAt" from video_events where run_id = $1', [runId]);
        const { rows: answers } = await client.query('select question_id as "questionId", correct from answer_events where run_id = $1', [runId]);
        // The endpoint has settled the run's state above, so the checks see the run as active in
        // both cases; finishedAt is this request's clock (the caps grow with a bonus dive's time).
        const reason = flagReason({ status: 'active', startedAt: run.started_at, finishedAt: run.now }, videos, event, config, answers);
        if (refinish && reason) {
          // A bonus dive that fails a check keeps the first, honest finish.
          outcome = { status: 'finished', playerId: run.player_id, previousRank };
        } else {
          const status = reason ? 'flagged' : 'finished';
          await client.query(
            `update runs set status = $2, flag_reason = $3, score = $4, pest_hits = $5, pest_touches = $6, eggs = $7,
               rings = $8, chain_rings = $9, quiz_correct = $10, finished_at = coalesce(finished_at, now()), last_seen_at = now()
             where id = $1`,
            [
              runId,
              status,
              reason,
              event.score,
              event.breakdown.pestHits,
              event.breakdown.pestTouches,
              event.breakdown.eggs,
              event.breakdown.rings,
              event.breakdown.chainRings,
              event.breakdown.quizCorrect,
            ],
          );
          outcome = { status, reason, playerId: run.player_id, previousRank };
        }
      }
    }
    await client.query('commit');
  } catch (error) {
    await client.query('rollback').catch(() => {});
    throw error;
  } finally {
    client.release();
  }
  if (outcome.status === 'flagged') return json({ status: 'flagged', reason: outcome.reason });
  return json({ status: 'finished', ...(await standing(pool, outcome.playerId)), previousRank: outcome.previousRank });
}

export const POST = handle(async (request) => {
  const runId = runIdFrom(request.url);
  if (!isUuid(runId)) throw new HttpError(404, 'run');
  const event = parseEvent(await readJson(request, config.server.maxBodyBytes));
  const db = getPool();
  if (event.type === 'ping') return ping(db, runId);
  if (event.type === 'video') return video(db, runId, event.piece);
  if (event.type === 'answer') return answer(db, runId, event.questionId, event.choice);
  return finish(db, runId, event);
});
