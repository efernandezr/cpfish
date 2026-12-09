import { describe, it, expect } from 'vitest';
import { twinkleLevels } from '../../src/game/twinkle.js';
import { config } from '../../shared/config.js';

const look = config.christmas.lights;

describe('twinkleLevels', () => {
  it('gives each bulb a level in [low, 1], not all equal', () => {
    const levels = twinkleLevels(0, 8, look);
    expect(levels).toHaveLength(8);
    for (const level of levels) {
      expect(level).toBeGreaterThanOrEqual(look.low);
      expect(level).toBeLessThanOrEqual(1);
    }
    expect(new Set(levels.map((v) => v.toFixed(6))).size).toBeGreaterThan(1);
  });

  it('is a pure function of the time (a frozen tank holds still)', () => {
    expect(twinkleLevels(3.7, 8, look)).toEqual(twinkleLevels(3.7, 8, look));
  });

  it('gives every bulb 1 under reduced motion', () => {
    expect(twinkleLevels(1.3, 8, look, true)).toEqual(Array(8).fill(1));
  });
});
