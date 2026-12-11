// The baseline of Enrique's flagReason (api/_lib/flag-run.js): one test per reason, and a clean
// run that passes. Rewrite these with his rules.
import { describe, it, expect } from 'vitest';
import { config } from '../../shared/config.js';
import { scoreRun } from '../../shared/scoring.js';
import { flagReason } from '../../api/_lib/flag-run.js';

const startedAt = new Date('2026-12-07T09:00:00Z');
const after = (seconds) => new Date(startedAt.getTime() + seconds * 1000);
const run = (seconds = 300, status = 'active') => ({ status, startedAt, finishedAt: after(seconds) });
const allVideos = config.pieces.map((piece, index) => ({ piece: piece.id, completedAt: after(30 * (index + 1)) }));
// A breakdown as the server parses it (Plans 4b and 4d: the ring and quiz counts are always there,
// 0 when not sent).
const finish = (breakdown, score) => {
  const full = { rings: 0, chainRings: 0, quizCorrect: 0, ...breakdown };
  const counts = { videos: config.pieces.length, ...full };
  return { score: score ?? scoreRun(counts, config), breakdown: full };
};
const honest = finish({ pestHits: 31, pestTouches: 2, eggs: 2, rings: 12, chainRings: 5 });

describe('flagReason (baseline)', () => {
  it('ranks an honest run', () => {
    expect(honest.score).toBe(5000 + 31 * 50 - 2 * 25 + 2 * 250 + 12 * 25 + 5 * 25);
    expect(flagReason(run(), allVideos, honest, config)).toBeNull();
  });

  it('ranks every ring passed, all but the first chained (Plan 4b)', () => {
    expect(flagReason(run(), allVideos, finish({ pestHits: 0, pestTouches: 0, eggs: 0, rings: 30, chainRings: 29 }), config)).toBeNull();
    expect(flagReason(run(), allVideos, finish({ pestHits: 0, pestTouches: 0, eggs: 0, rings: 0, chainRings: 0 }), config)).toBeNull();
  });

  it('flags more rings than the trails hold (Plan 4b)', () => {
    expect(flagReason(run(), allVideos, finish({ pestHits: 0, pestTouches: 0, eggs: 0, rings: 31, chainRings: 0 }), config)).toBe('too-many-rings');
  });

  it('flags more chain rings than the rings after the first, or than 29 (Plan 4b)', () => {
    expect(flagReason(run(), allVideos, finish({ pestHits: 0, pestTouches: 0, eggs: 0, rings: 3, chainRings: 3 }), config)).toBe('too-many-chains');
    expect(flagReason(run(), allVideos, finish({ pestHits: 0, pestTouches: 0, eggs: 0, rings: 0, chainRings: 1 }), config)).toBe('too-many-chains');
    expect(flagReason(run(), allVideos, finish({ pestHits: 0, pestTouches: 0, eggs: 0, rings: 30, chainRings: 30 }), config)).toBe('too-many-chains');
    expect(flagReason(run(), allVideos, finish({ pestHits: 0, pestTouches: 0, eggs: 0, rings: 3, chainRings: 2 }), config)).toBeNull();
  });

  it('checks the score with the ring counts in it (Plan 4b)', () => {
    const withoutRings = { ...honest, score: honest.score - 12 * 25 - 5 * 25 };
    expect(flagReason(run(), allVideos, withoutRings, config)).toBe('score-mismatch');
  });

  it('counts the right quiz answers the server recorded, and flags more than that or than the balloons hold (Plan 4d)', () => {
    const answers = [
      { questionId: 1, correct: true },
      { questionId: 2, correct: false },
      { questionId: 3, correct: true },
    ];
    const two = finish({ pestHits: 0, pestTouches: 0, eggs: 0, quizCorrect: 2 });
    expect(two.score).toBe(5000 + 200);
    expect(flagReason(run(), allVideos, two, config, answers)).toBeNull();
    expect(flagReason(run(), allVideos, finish({ pestHits: 0, pestTouches: 0, eggs: 0, quizCorrect: 1 }), config, answers)).toBeNull();
    expect(flagReason(run(), allVideos, finish({ pestHits: 0, pestTouches: 0, eggs: 0, quizCorrect: 3 }), config, answers)).toBe('too-many-answers');
    expect(flagReason(run(), allVideos, two, config)).toBe('too-many-answers');
    const every = Array.from({ length: 41 }, (_, i) => ({ questionId: i + 1, correct: true }));
    expect(flagReason(run(), allVideos, finish({ pestHits: 0, pestTouches: 0, eggs: 0, quizCorrect: 41 }), config, every)).toBe('too-many-answers');
    expect(flagReason(run(), allVideos, finish({ pestHits: 0, pestTouches: 0, eggs: 0, quizCorrect: 40 }), config, every)).toBeNull();
    // The score must carry the answers: 2 right answers at 100 each.
    expect(flagReason(run(), allVideos, { ...two, score: two.score - 200 }, config, answers)).toBe('score-mismatch');
  });

  it('flags a run that is not active', () => {
    expect(flagReason(run(300, 'finished'), allVideos, honest, config)).toBe('not-active');
    expect(flagReason(run(300, 'flagged'), allVideos, honest, config)).toBe('not-active');
  });

  it('flags a run shorter than the team videos laid end to end', () => {
    expect(flagReason(run(39.9), allVideos, honest, config)).toBe('short-run');
    expect(flagReason(run(40), allVideos, honest, config)).toBeNull();
  });

  it('flags more Golden Eggs than the tank hides', () => {
    expect(flagReason(run(), allVideos, finish({ pestHits: 0, pestTouches: 0, eggs: 3 }), config)).toBe('too-many-eggs');
  });

  it('flags more pest hits than the swarms could offer in the run time', () => {
    // 60 s: 25 at the start plus 5 swarms times 3 regrown.
    expect(flagReason(run(60), allVideos, finish({ pestHits: 40, pestTouches: 0, eggs: 0 }), config)).toBeNull();
    expect(flagReason(run(60), allVideos, finish({ pestHits: 41, pestTouches: 0, eggs: 0 }), config)).toBe('too-many-hits');
  });

  it('flags more pest touches than one per touch cooldown', () => {
    expect(flagReason(run(60), allVideos, finish({ pestHits: 0, pestTouches: 60, eggs: 0 }), config)).toBeNull();
    expect(flagReason(run(60), allVideos, finish({ pestHits: 0, pestTouches: 61, eggs: 0 }), config)).toBe('too-many-touches');
  });

  it('flags a score that scoreRun does not give for the server videos and the breakdown', () => {
    expect(flagReason(run(), allVideos, { ...honest, score: honest.score + 50 }, config)).toBe('score-mismatch');
  });

  it('never trusts a client video count: the score is checked against the server events', () => {
    const claimed = { score: honest.score, breakdown: { ...honest.breakdown, videos: 5 } };
    expect(flagReason(run(), allVideos, claimed, config)).toBeNull();
    // Four server videos: the five-video score no longer adds up.
    expect(flagReason(run(), allVideos.slice(0, 4), claimed, config)).toBe('score-mismatch');
  });
});

// Partial dives (Enrique, 2026-12-11, docs/plans/partial-dive-points.md): a player who leaves before
// the fifth piece keeps the points. These describe the rules Enrique writes into flagReason:
// no 'missing-videos' any more, and 'short-run' measured against the videos the run watched.
describe('flagReason (partial dives)', () => {
  // Pieces 1 and 3 watched, each counted once however often its event came.
  const twoVideos = [allVideos[0], allVideos[2]];
  const partial = (breakdown, videos = 2) => {
    const full = { pestHits: 0, pestTouches: 0, eggs: 0, rings: 0, chainRings: 0, quizCorrect: 0, ...breakdown };
    return { score: scoreRun({ videos, ...full }, config), breakdown: full };
  };

  it('ranks a dive left after two videos, scored with two videos', () => {
    const left = partial({ pestHits: 12, pestTouches: 1, eggs: 1, rings: 4, chainRings: 2 });
    expect(left.score).toBe(2000 + 12 * 50 - 25 + 250 + 4 * 25 + 2 * 25);
    expect(flagReason(run(), twoVideos, left, config)).toBeNull();
  });

  it('ranks a dive left before any video, from its pests, rings and answers alone', () => {
    const answers = [{ questionId: 1, correct: true }];
    expect(flagReason(run(120), [], partial({ pestHits: 20, rings: 3, quizCorrect: 1 }, 0), config, answers)).toBeNull();
  });

  it('counts a repeated video event once', () => {
    expect(flagReason(run(), [allVideos[0], { ...allVideos[0] }], partial({}, 1), config)).toBeNull();
  });

  it('measures short-run against the watched videos only', () => {
    // Two 8 s videos: 16 s at least.
    expect(flagReason(run(15.9), twoVideos, partial({}), config)).toBe('short-run');
    expect(flagReason(run(16), twoVideos, partial({}), config)).toBeNull();
    expect(flagReason(run(0.5), [], partial({ pestHits: 1 }, 0), config)).toBeNull();
  });

  it('flags a partial score that claims more videos than the server holds', () => {
    expect(flagReason(run(), twoVideos, partial({ pestHits: 3 }, 5), config)).toBe('score-mismatch');
  });

  it('keeps every cap for a partial dive', () => {
    expect(flagReason(run(60), twoVideos, partial({ pestHits: 41 }), config)).toBe('too-many-hits');
    expect(flagReason(run(60), twoVideos, partial({ pestTouches: 61 }), config)).toBe('too-many-touches');
    expect(flagReason(run(), twoVideos, partial({ eggs: 3 }), config)).toBe('too-many-eggs');
  });
});
