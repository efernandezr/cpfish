import { describe, it, expect } from 'vitest';
import { config } from '../../shared/config.js';
import { scoreRun } from '../../shared/scoring.js';
import { useTestDatabase } from './helpers/db.js';
import { postJson, read } from './helpers/requests.js';
import { seedTeam, seedPlayer, seedQuestion } from './helpers/seed.js';
import { POST as startRun } from '../../api/runs/index.js';
import { POST as sendEvent, runIdFrom, parseEvent } from '../../api/runs/[runId]/events.js';

const db = await useTestDatabase('events');

// A player in a team of their own, with a session, and a run started through POST /api/runs.
let divers = 0;
async function newRun(name = 'Ana Silva') {
  divers += 1;
  const team = await seedTeam(db.pool, { name: `Team ${divers}` });
  const player = await seedPlayer(db.pool, { name, local: `diver.${divers}`, teamId: team.id });
  const { body } = await read(await startRun(postJson('/api/runs', {}, { cookie: player.cookie })));
  return { runId: body.runId, playerId: player.id, cookie: player.cookie };
}
const send = async (runId, event) => read(await sendEvent(postJson(`/api/runs/${runId}/events`, event)));
// Moves a run's start back, as if the player had dived for that many seconds.
const age = (runId, seconds) => db.pool.query("update runs set started_at = now() - make_interval(secs => $2) where id = $1", [runId, seconds]);
const watchAll = async (runId) => {
  for (const piece of config.pieces) await send(runId, { type: 'video', piece: piece.id });
};
const finishEvent = (breakdown, score) => ({
  type: 'finish',
  score: score ?? scoreRun({ videos: config.pieces.length, ...breakdown }, config),
  breakdown,
});
const honest = finishEvent({ pestHits: 31, pestTouches: 2, eggs: 2, rings: 12, chainRings: 5, quizCorrect: 0 });
// Plans 4b and 4d: what the parser makes of any breakdown, the ring and quiz counts 0 when missing.
const parsed = (event) => ({ ...event, breakdown: { rings: 0, chainRings: 0, quizCorrect: 0, ...event.breakdown } });

// A run that watched every video for `seconds`, ready to finish.
async function readyRun(name, seconds = 300) {
  const run = await newRun(name);
  await watchAll(run.runId);
  await age(run.runId, seconds);
  return run;
}

describe('event parsing', () => {
  it('reads the run id from the path', () => {
    expect(runIdFrom('http://localhost:3000/api/runs/7b0c8d2e-3f4a-4b5c-8d6e-7f8091a2b3c4/events')).toBe('7b0c8d2e-3f4a-4b5c-8d6e-7f8091a2b3c4');
    expect(runIdFrom('http://localhost:3000/api/runs/abc/events?runId=abc')).toBe('abc');
    expect(runIdFrom('http://localhost:3000/api/runs')).toBeNull();
    expect(runIdFrom('http://localhost:3000/api/runs/%E0%A4%A/events')).toBeNull();
  });

  it('accepts the four event types and nothing else', () => {
    expect(parseEvent({ type: 'ping', extra: 1 })).toEqual({ type: 'ping' });
    expect(parseEvent({ type: 'video', piece: 3 })).toEqual({ type: 'video', piece: 3 });
    // Plan 4d: an answer names a question and one of its four options.
    expect(parseEvent({ type: 'answer', questionId: 7, choice: 3, extra: 1 })).toEqual({ type: 'answer', questionId: 7, choice: 3 });
    expect(parseEvent({ ...honest, breakdown: { ...honest.breakdown, videos: 5 } })).toEqual(honest);
    // A finish from a game older than the rings has no ring counts: it counts none.
    const older = finishEvent({ pestHits: 31, pestTouches: 2, eggs: 2 });
    expect(parseEvent(older)).toEqual(parsed(older));
    const refused = [
      { type: 'finish', score: 100, breakdown: { ...honest.breakdown, rings: -1 } },
      { type: 'finish', score: 100, breakdown: { ...honest.breakdown, rings: 2, chainRings: 3 } },
      { type: 'finish', score: 100, breakdown: { ...honest.breakdown, chainRings: 1.5 } },
      { type: 'video', piece: 6 },
      { type: 'video', piece: '3' },
      { type: 'answer', questionId: 7, choice: 4 },
      { type: 'answer', questionId: 7, choice: -1 },
      { type: 'answer', questionId: 7, choice: '1' },
      { type: 'answer', questionId: 0, choice: 1 },
      { type: 'answer', questionId: 1.5, choice: 1 },
      { type: 'answer', choice: 1 },
      { type: 'finish', score: 100, breakdown: { ...honest.breakdown, quizCorrect: -1 } },
      { type: 'finish', score: -1, breakdown: honest.breakdown },
      { type: 'finish', score: 1.5, breakdown: honest.breakdown },
      { type: 'finish', score: 100, breakdown: { pestHits: 1, pestTouches: 0 } },
      { type: 'finish', score: 100 },
      { type: 'jump' },
    ];
    for (const body of refused) expect(() => parseEvent(body), JSON.stringify(body)).toThrow('event');
  });
});

describe.skipIf(!db)('POST /api/runs/:runId/events', () => {
  it('answers a ping and moves last_seen_at on', async () => {
    const { runId } = await newRun();
    await db.pool.query("update runs set last_seen_at = now() - interval '1 minute' where id = $1", [runId]);
    const answer = await send(runId, { type: 'ping' });
    expect(answer).toEqual({ status: 200, cache: 'no-store', body: { ok: true } });
    const { rows } = await db.pool.query("select now() - last_seen_at < interval '5 seconds' as fresh from runs where id = $1", [runId]);
    expect(rows[0].fresh).toBe(true);
  });

  it('records a video once per piece and counts them', async () => {
    const { runId } = await newRun();
    expect((await send(runId, { type: 'video', piece: 3 })).body).toEqual({ ok: true, videosWatched: 1 });
    expect((await send(runId, { type: 'video', piece: 3 })).body).toEqual({ ok: true, videosWatched: 1 });
    expect((await send(runId, { type: 'video', piece: 1 })).body).toEqual({ ok: true, videosWatched: 2 });
    expect(await send(runId, { type: 'video', piece: 9 })).toMatchObject({ status: 400, body: { error: 'event' } });
  });

  it('records a quiz answer against the question once per run, answers the right index, and counts the right ones at the finish (Plan 4d)', async () => {
    const basel = await seedQuestion(db.pool, { correct: 1 });
    const maize = await seedQuestion(db.pool, { balloon: 2, body: 'Callisto is a herbicide for which crop above all?', options: ['Rice', 'Maize', 'Cotton', 'Potatoes'], correct: 1 });
    const draft = await seedQuestion(db.pool, { balloon: 3, published: false, correct: 0 });
    const { runId } = await readyRun('Ana Silva');
    expect(await send(runId, { type: 'answer', questionId: basel, choice: 1 })).toEqual({ status: 200, cache: 'no-store', body: { ok: true, correct: true, answer: 1 } });
    expect((await send(runId, { type: 'answer', questionId: maize, choice: 3 })).body).toEqual({ ok: true, correct: false, answer: 1 });
    // The second answer to a question gets the stored result, right or not.
    expect((await send(runId, { type: 'answer', questionId: maize, choice: 1 })).body).toEqual({ ok: true, correct: false, answer: 1 });
    // A question unpublished mid-dive still answers; an unknown one is no event.
    expect((await send(runId, { type: 'answer', questionId: draft, choice: 0 })).body).toEqual({ ok: true, correct: true, answer: 0 });
    expect(await send(runId, { type: 'answer', questionId: 999999, choice: 0 })).toMatchObject({ status: 400, body: { error: 'event' } });
    const { rows: events } = await db.pool.query('select question_id, choice, correct from answer_events where run_id = $1 order by question_id', [runId]);
    expect(events).toEqual([
      { question_id: basel, choice: 1, correct: true },
      { question_id: maize, choice: 3, correct: false },
      { question_id: draft, choice: 0, correct: true },
    ]);
    // The finish counts the two right answers: 100 each through scoreRun.
    const two = finishEvent({ pestHits: 0, pestTouches: 0, eggs: 0, rings: 0, chainRings: 0, quizCorrect: 2 });
    expect(two.score).toBe(5000 + 200);
    expect((await send(runId, two)).body).toEqual({ status: 'finished', rank: 1, bestScore: two.score, previousRank: null });
    const { rows } = await db.pool.query('select quiz_correct from runs where id = $1', [runId]);
    expect(rows[0].quiz_correct).toBe(2);
    expect(await send(runId, { type: 'answer', questionId: basel, choice: 1 })).toMatchObject({ status: 409, body: { error: 'state' } });
  });

  it('ranks a finish whose right answer named a question the admin deleted mid-dive (migration 005)', async () => {
    const id = await seedQuestion(db.pool);
    const { runId } = await readyRun('Ana Silva');
    expect((await send(runId, { type: 'answer', questionId: id, choice: 1 })).body).toEqual({ ok: true, correct: true, answer: 1 });
    await db.pool.query('delete from questions where id = $1', [id]);
    const one = finishEvent({ pestHits: 0, pestTouches: 0, eggs: 0, rings: 0, chainRings: 0, quizCorrect: 1 });
    expect(await send(runId, one)).toEqual({ status: 200, cache: 'no-store', body: { status: 'finished', rank: 1, bestScore: one.score, previousRank: null } });
    const { rows } = await db.pool.query('select quiz_correct from runs where id = $1', [runId]);
    expect(rows[0].quiz_correct).toBe(1);
  });

  it('finishes an honest run with its rank and best score, and stores the breakdown', async () => {
    const { runId } = await readyRun('Ana Silva');
    expect(await send(runId, honest)).toEqual({ status: 200, cache: 'no-store', body: { status: 'finished', rank: 1, bestScore: honest.score, previousRank: null } });
    const { rows } = await db.pool.query('select status, score, pest_hits, pest_touches, eggs, rings, chain_rings, flag_reason, finished_at from runs where id = $1', [runId]);
    expect(rows[0]).toMatchObject({ status: 'finished', score: honest.score, pest_hits: 31, pest_touches: 2, eggs: 2, rings: 12, chain_rings: 5, flag_reason: null });
    expect(rows[0].finished_at).toBeInstanceOf(Date);
  });

  it('ranks against the other players, ties to the earlier finish, and keeps the best score', async () => {
    const ana = await readyRun('Ana Silva');
    expect((await send(ana.runId, honest)).body.rank).toBe(1);
    const bo = await readyRun('Bo Lee');
    // Same score, later finish: second.
    expect((await send(bo.runId, honest)).body).toEqual({ status: 'finished', rank: 2, bestScore: honest.score, previousRank: null });
    const better = finishEvent({ pestHits: 40, pestTouches: 0, eggs: 2 });
    const bo2 = await startRun(postJson('/api/runs', {}, { cookie: bo.cookie })).then(read);
    await watchAll(bo2.body.runId);
    await age(bo2.body.runId, 300);
    // Plan 4c: previousRank is Bo's rank before this finish counted.
    expect((await send(bo2.body.runId, better)).body).toEqual({ status: 'finished', rank: 1, bestScore: better.score, previousRank: 2 });
    // A worse run later keeps Bo's best.
    const bo3 = await startRun(postJson('/api/runs', {}, { cookie: bo.cookie })).then(read);
    await watchAll(bo3.body.runId);
    await age(bo3.body.runId, 300);
    expect((await send(bo3.body.runId, finishEvent({ pestHits: 0, pestTouches: 0, eggs: 0 }))).body).toEqual({ status: 'finished', rank: 1, bestScore: better.score, previousRank: 1 });
  });

  const flagged = [
    ['short-run', async () => [await readyRun('Ana Silva', 20), honest]],
    ['too-many-eggs', async () => [await readyRun('Ana Silva'), finishEvent({ pestHits: 0, pestTouches: 0, eggs: 3 })]],
    ['too-many-hits', async () => [await readyRun('Ana Silva', 60), finishEvent({ pestHits: 41, pestTouches: 0, eggs: 0 })]],
    ['too-many-touches', async () => [await readyRun('Ana Silva', 60), finishEvent({ pestHits: 0, pestTouches: 61, eggs: 0 })]],
    ['too-many-rings', async () => [await readyRun('Ana Silva'), finishEvent({ pestHits: 0, pestTouches: 0, eggs: 0, rings: 31, chainRings: 0 })]],
    ['too-many-chains', async () => [await readyRun('Ana Silva'), finishEvent({ pestHits: 0, pestTouches: 0, eggs: 0, rings: 4, chainRings: 4 })]],
    // Plan 4d: one right answer claimed, no answer event on the server.
    ['too-many-answers', async () => [await readyRun('Ana Silva'), finishEvent({ pestHits: 0, pestTouches: 0, eggs: 0, rings: 0, chainRings: 0, quizCorrect: 1 })]],
    ['score-mismatch', async () => [await readyRun('Ana Silva'), { ...honest, score: honest.score + 1000 }]],
  ];
  for (const [reason, setup] of flagged) {
    it(`flags a ${reason} run: stored, never ranked`, async () => {
      const [run, event] = await setup();
      expect(await send(run.runId, event)).toEqual({ status: 200, cache: 'no-store', body: { status: 'flagged', reason } });
      const { rows } = await db.pool.query('select status, flag_reason, score from runs where id = $1', [run.runId]);
      expect(rows[0]).toEqual({ status: 'flagged', flag_reason: reason, score: event.score });
      const honestRun = await readyRun('Bo Lee');
      expect((await send(honestRun.runId, honest)).body.rank).toBe(1);
    });
  }

  // Partial dives (Enrique, 2026-12-11, docs/plans/partial-dive-points.md): a dive left before the
  // fifth piece keeps its points and ranks by its score like any other dive.
  it('ranks a dive left after two videos, scored with the two the server recorded', async () => {
    const run = await newRun('Ana Silva');
    for (const piece of config.pieces.slice(0, 2)) await send(run.runId, { type: 'video', piece: piece.id });
    await age(run.runId, 120);
    const breakdown = { pestHits: 6, pestTouches: 1, eggs: 0, rings: 3, chainRings: 1, quizCorrect: 0 };
    const left = finishEvent(breakdown, scoreRun({ videos: 2, ...breakdown }, config));
    expect((await send(run.runId, left)).body).toEqual({ status: 'finished', rank: 1, bestScore: left.score, previousRank: null });
    // A full dive by another player ranks above it; the partial dive stays on the board.
    const full = await readyRun('Bo Lee');
    expect((await send(full.runId, honest)).body.rank).toBe(1);
    const { rows } = await db.pool.query('select status, score from runs where id = $1', [run.runId]);
    expect(rows[0]).toEqual({ status: 'finished', score: left.score });
  });

  it('flags a partial dive whose score claims five videos', async () => {
    const run = await newRun();
    for (const piece of config.pieces.slice(0, 4)) await send(run.runId, { type: 'video', piece: piece.id });
    await age(run.runId, 300);
    expect((await send(run.runId, honest)).body).toEqual({ status: 'flagged', reason: 'score-mismatch' });
  });

  it('keeps the best of a partial and a full dive by one player', async () => {
    const partial = await newRun('Ana Silva');
    await send(partial.runId, { type: 'video', piece: config.pieces[0].id });
    await age(partial.runId, 60);
    const breakdown = { pestHits: 0, pestTouches: 0, eggs: 0, rings: 0, chainRings: 0, quizCorrect: 0 };
    await send(partial.runId, finishEvent(breakdown, scoreRun({ videos: 1, ...breakdown }, config)));
    const { body } = await read(await startRun(postJson('/api/runs', {}, { cookie: partial.cookie })));
    await watchAll(body.runId);
    await age(body.runId, 300);
    expect((await send(body.runId, honest)).body).toEqual({ status: 'finished', rank: 1, bestScore: honest.score, previousRank: 1 });
  });

  it('stores a finish from an older game with no rings and no quiz count, and ranks it (Plans 4b and 4d)', async () => {
    const { runId } = await readyRun('Ana Silva');
    const older = finishEvent({ pestHits: 31, pestTouches: 2, eggs: 2 });
    expect((await send(runId, older)).body).toEqual({ status: 'finished', rank: 1, bestScore: older.score, previousRank: null });
    const { rows } = await db.pool.query('select rings, chain_rings, quiz_correct from runs where id = $1', [runId]);
    expect(rows[0]).toEqual({ rings: 0, chain_rings: 0, quiz_correct: 0 });
  });

  it('returns the stored result for a repeated finish with the same body', async () => {
    const { runId } = await readyRun('Ana Silva');
    const first = await send(runId, honest);
    expect(await send(runId, honest)).toEqual({ ...first, body: { ...first.body, previousRank: 1 } });
    // The same score with other counts is not a higher score: nothing changes (Plan 4c).
    expect(await send(runId, { ...honest, breakdown: { ...honest.breakdown, chainRings: 4 } })).toMatchObject({ status: 200, body: { status: 'finished', rank: 1, bestScore: honest.score } });
    const { rows } = await db.pool.query('select chain_rings from runs where id = $1', [runId]);
    expect(rows[0].chain_rings).toBe(5);
    const short = await readyRun('Bo Lee', 10);
    expect((await send(short.runId, honest)).body).toEqual({ status: 'flagged', reason: 'short-run' });
    expect((await send(short.runId, honest)).body).toEqual({ status: 'flagged', reason: 'short-run' });
  });

  it('refuses a ping and a video for a run that is not active with 409, and a lower finish changes nothing', async () => {
    const { runId } = await readyRun('Ana Silva');
    await send(runId, honest);
    expect(await send(runId, { type: 'ping' })).toMatchObject({ status: 409, body: { error: 'state' } });
    expect(await send(runId, { type: 'video', piece: 1 })).toMatchObject({ status: 409, body: { error: 'state' } });
    const lower = { ...honest, score: honest.score - 50, breakdown: { ...honest.breakdown, pestHits: 30 } };
    expect((await send(runId, lower)).body).toEqual({ status: 'finished', rank: 1, bestScore: honest.score, previousRank: 1 });
    const { rows } = await db.pool.query('select score, pest_hits from runs where id = $1', [runId]);
    expect(rows[0]).toEqual({ score: honest.score, pest_hits: 31 });
  });

  // Plan 4c (spec 6): the bonus dive sends the finish again with more pest hits.
  describe('a second finish for a finished run (the bonus dive)', () => {
    const bonus = finishEvent({ pestHits: 45, pestTouches: 3, eggs: 2, rings: 12, chainRings: 5 });

    it('replaces the score and the counts when the score is higher and passes the checks, keeping finished_at', async () => {
      const bo = await readyRun('Bo Lee');
      await send(bo.runId, honest);
      const ana = await readyRun('Ana Silva');
      const first = await send(ana.runId, honest);
      expect(first.body).toEqual({ status: 'finished', rank: 2, bestScore: honest.score, previousRank: null });
      const before = (await db.pool.query('select finished_at, last_seen_at from runs where id = $1', [ana.runId])).rows[0];
      await db.pool.query("update runs set last_seen_at = now() - interval '1 minute' where id = $1", [ana.runId]);
      expect((await send(ana.runId, bonus)).body).toEqual({ status: 'finished', rank: 1, bestScore: bonus.score, previousRank: 2 });
      const { rows } = await db.pool.query('select status, score, pest_hits, pest_touches, finished_at, last_seen_at, flag_reason from runs where id = $1', [ana.runId]);
      expect(rows[0]).toMatchObject({ status: 'finished', score: bonus.score, pest_hits: 45, pest_touches: 3, flag_reason: null });
      expect(rows[0].finished_at.getTime()).toBe(before.finished_at.getTime());
      expect(rows[0].last_seen_at.getTime()).toBeGreaterThan(before.last_seen_at.getTime() - 1000);
    });

    it('keeps the first finish when the higher score fails a check, without flagging the run', async () => {
      const { runId } = await readyRun('Ana Silva');
      await send(runId, honest);
      // More eggs than the tank hides: too-many-eggs on a first finish.
      const greedy = finishEvent({ pestHits: 31, pestTouches: 2, eggs: 3, rings: 12, chainRings: 5 });
      expect((await send(runId, greedy)).body).toEqual({ status: 'finished', rank: 1, bestScore: honest.score, previousRank: 1 });
      const { rows } = await db.pool.query('select status, score, eggs, flag_reason from runs where id = $1', [runId]);
      expect(rows[0]).toEqual({ status: 'finished', score: honest.score, eggs: 2, flag_reason: null });
    });

    it('measures the caps to this request, not to the first finish', async () => {
      // 300 s of play allow 5 x (5 + 15) = 100 hits; the bonus finish below claims 110.
      const { runId } = await readyRun('Ana Silva', 300);
      await send(runId, honest);
      const tooMany = finishEvent({ pestHits: 110, pestTouches: 0, eggs: 2, rings: 12, chainRings: 5 });
      expect((await send(runId, tooMany)).body).toMatchObject({ status: 'finished', bestScore: honest.score });
      // Another 100 s of bonus play (the run's clock, measured now) allow 125: the same body passes.
      await age(runId, 400);
      expect((await send(runId, tooMany)).body).toMatchObject({ status: 'finished', bestScore: tooMany.score, previousRank: 1, rank: 1 });
    });

    it('stops growing the caps at server.maxRunSec: a bonus dive past it earns no more', async () => {
      const { runId } = await readyRun('Ana Silva', 300);
      await send(runId, honest);
      // At maxRunSec the hit cap is 5 x (5 + 90) = 475; 480 hits never pass, however long the dive.
      const beyond = finishEvent({ pestHits: 480, pestTouches: 0, eggs: 2, rings: 12, chainRings: 5 });
      await age(runId, config.server.maxRunSec + 600);
      expect((await send(runId, beyond)).body).toMatchObject({ status: 'finished', bestScore: honest.score });
      const { rows } = await db.pool.query('select score, pest_hits from runs where id = $1', [runId]);
      expect(rows[0]).toEqual({ score: honest.score, pest_hits: 31 });
    });

    it('gives a flagged run no second chance', async () => {
      const short = await readyRun('Ana Silva', 10);
      expect((await send(short.runId, honest)).body).toEqual({ status: 'flagged', reason: 'short-run' });
      await age(short.runId, 300);
      expect(await send(short.runId, bonus)).toMatchObject({ status: 409, body: { error: 'state' } });
    });
  });

  it('answers 404 for an unknown or malformed run id', async () => {
    for (const event of [{ type: 'ping' }, { type: 'video', piece: 1 }, honest]) {
      expect(await send('7b0c8d2e-3f4a-4b5c-8d6e-7f8091a2b3c4', event)).toMatchObject({ status: 404, body: { error: 'run' } });
    }
    expect(await send('not-a-run', { type: 'ping' })).toMatchObject({ status: 404, body: { error: 'run' } });
  });

  it('finishes a hidden player without a rank', async () => {
    const { runId, playerId } = await readyRun('Hidden Name');
    await db.pool.query('update players set hidden = true where id = $1', [playerId]);
    expect((await send(runId, honest)).body).toEqual({ status: 'finished', rank: null, bestScore: honest.score, previousRank: null });
  });

  it('counts only one of two finishes sent at the same time: the second sees the first stored', async () => {
    const { runId } = await readyRun('Ana Silva');
    const other = { ...honest, score: honest.score - 50, breakdown: { ...honest.breakdown, pestHits: 30 } };
    const answers = await Promise.all([send(runId, honest), send(runId, other)]);
    expect(answers.map((answer) => answer.status)).toEqual([200, 200]);
    expect(answers.map((answer) => answer.body.bestScore)).toEqual([honest.score, honest.score]);
    const { rows } = await db.pool.query('select score from runs where id = $1', [runId]);
    expect(rows[0].score).toBe(honest.score);
  });
});
