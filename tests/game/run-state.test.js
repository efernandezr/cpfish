import { describe, it, expect } from 'vitest';
import { createRunState, completePiece, recordPestHit, recordPestTouch, completeEgg, beginBonus, scoresPests, recordQuizCorrect, savesOnLeave, finishBreakdown } from '../../src/game/run-state.js';

describe('run state', () => {
  it('starts with nothing found', () => {
    expect(createRunState([1, 2, 3], [1, 2])).toEqual({
      pieceIds: [1, 2, 3],
      eggIds: [1, 2],
      found: [],
      foundEggs: [],
      passedRings: [],
      lastRingAt: null,
      finished: false,
      bonus: false,
      counts: { videos: 0, pestHits: 0, pestTouches: 0, eggs: 0, rings: 0, chainRings: 0, quizCorrect: 0 },
    });
  });

  it('counts a right quiz answer while the run is open, never after the finish or in the bonus dive (Plan 4d)', () => {
    const start = createRunState([1]);
    const one = recordQuizCorrect(start);
    expect(one.counts.quizCorrect).toBe(1);
    expect(recordQuizCorrect(one).counts.quizCorrect).toBe(2);
    expect(start.counts.quizCorrect).toBe(0);
    const finished = completePiece(one, 1);
    expect(recordQuizCorrect(finished)).toBe(finished);
    const bonus = beginBonus(finished);
    expect(recordQuizCorrect(bonus)).toBe(bonus);
  });

  it('records a completed piece', () => {
    const run = completePiece(createRunState([1, 2, 3]), 2);
    expect(run.found).toEqual([2]);
    expect(run.finished).toBe(false);
  });

  it('ignores a repeated or unknown piece', () => {
    const once = completePiece(createRunState([1, 2]), 1);
    expect(completePiece(once, 1)).toBe(once);
    expect(completePiece(once, 9)).toBe(once);
  });

  it('finishes when every piece is found', () => {
    let run = createRunState([1, 2]);
    run = completePiece(run, 2);
    run = completePiece(run, 1);
    expect(run.finished).toBe(true);
  });

  it('does not mutate the previous run', () => {
    const start = createRunState([1, 2]);
    completePiece(start, 1);
    expect(start.found).toEqual([]);
  });

  it('counts one video per newly completed piece, not for a repeat', () => {
    let run = completePiece(createRunState([1, 2]), 1);
    run = completePiece(run, 1);
    expect(run.counts.videos).toBe(1);
    run = completePiece(run, 2);
    expect(run.counts.videos).toBe(2);
  });

  it('counts pest hits and pest touches, one by default', () => {
    let run = createRunState([1]);
    run = recordPestHit(run);
    run = recordPestHit(run, 2);
    run = recordPestTouch(run);
    expect(run.counts).toEqual({ videos: 0, pestHits: 3, pestTouches: 1, eggs: 0, rings: 0, chainRings: 0, quizCorrect: 0 });
  });

  it('returns the same run for a count of 0', () => {
    const run = createRunState([1]);
    expect(recordPestHit(run, 0)).toBe(run);
    expect(recordPestTouch(run, 0)).toBe(run);
  });

  it('does not mutate the counts of the previous run', () => {
    const start = createRunState([1]);
    recordPestHit(start);
    recordPestTouch(start);
    completePiece(start, 1);
    expect(start.counts).toEqual({ videos: 0, pestHits: 0, pestTouches: 0, eggs: 0, rings: 0, chainRings: 0, quizCorrect: 0 });
  });

  it('counts each Golden Egg once, ignores unknown ones, and never finishes the run with them', () => {
    let run = createRunState([1], [1, 2]);
    run = completeEgg(run, 2);
    expect(run.foundEggs).toEqual([2]);
    expect(run.counts.eggs).toBe(1);
    expect(completeEgg(run, 2)).toBe(run);
    expect(completeEgg(run, 9)).toBe(run);
    run = completeEgg(run, 1);
    expect(run.counts.eggs).toBe(2);
    expect(run.finished).toBe(false);
  });

  it('starts with no eggs when none are given', () => {
    expect(createRunState([1]).eggIds).toEqual([]);
  });

  it('once finished, never counts another pest hit, pest touch or egg (the End card stays frozen)', () => {
    const finished = completePiece(createRunState([1], [1]), 1);
    expect(finished.finished).toBe(true);
    expect(recordPestHit(finished)).toBe(finished);
    expect(recordPestTouch(finished)).toBe(finished);
    expect(completeEgg(finished, 1)).toBe(finished);
  });

  // Plan 4c (spec 5.3): Keep diving reopens the pest counts, and only those.
  describe('bonus dive', () => {
    const finished = () => completePiece(createRunState([1], [1, 2]), 1);

    it('begins only after the finish, once', () => {
      const open = createRunState([1]);
      expect(beginBonus(open)).toBe(open);
      const bonus = beginBonus(finished());
      expect(bonus.bonus).toBe(true);
      expect(bonus.finished).toBe(true);
      expect(beginBonus(bonus)).toBe(bonus);
    });

    it('scores pests during the dive and in the bonus, not in between', () => {
      expect(scoresPests(createRunState([1]))).toBe(true);
      expect(scoresPests(finished())).toBe(false);
      expect(scoresPests(beginBonus(finished()))).toBe(true);
    });

    it('counts pest hits and touches again in the bonus', () => {
      let run = beginBonus(finished());
      run = recordPestHit(run, 2);
      run = recordPestTouch(run);
      expect(run.counts).toMatchObject({ pestHits: 2, pestTouches: 1 });
    });

    it('keeps the eggs frozen in the bonus', () => {
      const run = beginBonus(finished());
      const result = completeEgg(run, 2);
      expect(result).toBe(run);
      expect(result.foundEggs).toEqual(run.foundEggs);
      expect(result.counts.eggs).toBe(run.counts.eggs);
    });
  });
});

describe('leaving a dive (partial dives, 2026-12-11)', () => {
  const open = createRunState([1, 2, 3], [1]);

  it('saves an open dive that has scored, and nothing at 0 points', () => {
    const scored = completePiece(open, 2);
    expect(savesOnLeave(scored, 1000)).toBe(true);
    expect(savesOnLeave(open, 0)).toBe(false);
  });

  it('saves a bonus dive, never a finished dive waiting on the End card', () => {
    const finished = [1, 2, 3].reduce(completePiece, open);
    expect(finished.finished).toBe(true);
    expect(savesOnLeave(finished, 3000)).toBe(false);
    expect(savesOnLeave(beginBonus(finished), 3000)).toBe(true);
  });

  it('builds the finish breakdown without the video count', () => {
    const run = recordQuizCorrect(recordPestTouch(recordPestHit(completePiece(open, 1), 3)));
    expect(finishBreakdown(run.counts)).toEqual({ pestHits: 3, pestTouches: 1, eggs: 0, rings: 0, chainRings: 0, quizCorrect: 1 });
  });
});
