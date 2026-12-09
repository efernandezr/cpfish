import { describe, it, expect } from 'vitest';
import { config } from '../../shared/config.js';
import { scoreRun } from '../../shared/scoring.js';

const counts = (videos, pestHits, pestTouches, eggs = 0, rings = 0, chainRings = 0, quizCorrect = 0) => ({ videos, pestHits, pestTouches, eggs, rings, chainRings, quizCorrect });

describe('scoreRun', () => {
  it('scores 0 for an empty run', () => {
    expect(scoreRun(counts(0, 0, 0), config)).toBe(0);
  });

  it('gives 1,000 per video watched to the end', () => {
    expect(scoreRun(counts(3, 0, 0), config)).toBe(3000);
  });

  it('gives 50 per pest hit', () => {
    expect(scoreRun(counts(0, 4, 0), config)).toBe(200);
  });

  it('takes 25 per pest touch', () => {
    expect(scoreRun(counts(2, 0, 3), config)).toBe(1925);
  });

  it('adds the three sources together', () => {
    expect(scoreRun(counts(5, 12, 3), config)).toBe(5525);
  });

  it('never goes below 0', () => {
    expect(scoreRun(counts(0, 0, 4), config)).toBe(0);
    expect(scoreRun(counts(0, 1, 10), config)).toBe(0);
  });

  it('returns a whole number', () => {
    expect(Number.isInteger(scoreRun(counts(1, 3, 2), config))).toBe(true);
  });

  it('gives 250 per Golden Egg', () => {
    expect(scoreRun(counts(0, 0, 0, 2), config)).toBe(500);
    expect(scoreRun(counts(5, 12, 3, 2), config)).toBe(6025);
  });

  it('gives 25 per ring and 50 per chain ring (Plan 4b)', () => {
    expect(scoreRun(counts(0, 0, 0, 0, 1, 0), config)).toBe(25);
    expect(scoreRun(counts(0, 0, 0, 0, 2, 1), config)).toBe(75);
    // Every ring, 29 of them chained: the real maximum of 1,475 (the first ring is never a chain).
    expect(scoreRun(counts(0, 0, 0, 0, 30, 29), config)).toBe(1475);
    expect(scoreRun(counts(5, 12, 3, 2, 30, 29), config)).toBe(6025 + 1475);
  });

  it('counts no rings for counts from before the rings', () => {
    expect(scoreRun({ videos: 5, pestHits: 12, pestTouches: 3, eggs: 2 }, config)).toBe(6025);
  });

  it('gives 100 per right quiz answer, and none for counts from before the quiz (Plan 4d)', () => {
    expect(scoreRun(counts(0, 0, 0, 0, 0, 0, 1), config)).toBe(100);
    expect(scoreRun(counts(5, 12, 3, 2, 30, 29, 40), config)).toBe(6025 + 1475 + 4000);
    expect(scoreRun({ videos: 5, pestHits: 12, pestTouches: 3, eggs: 2, rings: 2, chainRings: 1 }, config)).toBe(6025 + 75);
    expect(scoreRun(counts(0, 0, 4, 0, 0, 0, 1), config)).toBe(0);
  });

  it('keeps the floor at 0 with the rings in the sum', () => {
    expect(scoreRun(counts(0, 0, 4, 0, 1, 0), config)).toBe(0);
    expect(scoreRun(counts(0, 0, 3, 0, 4, 0), config)).toBe(25);
  });

  it('reads the point values from config.scoring', () => {
    const custom = { ...config, scoring: { video: 10, pestHit: 2, pestTouch: -1, goldenEgg: 5, ring: 3, chainRing: 7, quizCorrect: 11 } };
    expect(scoreRun(counts(1, 1, 1, 1, 2, 1, 2), custom)).toBe(16 + 2 * 3 + 4 + 22);
  });

  it('does not change the counts it is given', () => {
    const given = counts(1, 2, 3, 1, 4, 2);
    scoreRun(given, config);
    expect(given).toEqual(counts(1, 2, 3, 1, 4, 2));
  });
});
