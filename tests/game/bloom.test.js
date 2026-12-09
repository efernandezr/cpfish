import { describe, it, expect } from 'vitest';
import { createBloom, startBloom, stepBloom, bloomAmount } from '../../src/game/bloom.js';

const smoothstep = (t) => t * t * (3 - 2 * t);

describe('bloom', () => {
  it('starts every zone at 0 with nothing growing', () => {
    const bloom = createBloom([1, 2, 3]);
    expect([1, 2, 3].map((id) => bloomAmount(bloom, id))).toEqual([0, 0, 0]);
    expect(bloom.growing).toEqual([]);
  });

  it('grows a started zone over durationSec along a smoothstep, then stops', () => {
    let bloom = startBloom(createBloom([1, 2]), 2);
    bloom = stepBloom(bloom, 0.5, 2);
    expect(bloomAmount(bloom, 2)).toBeCloseTo(smoothstep(0.25));
    bloom = stepBloom(bloom, 0.5, 2);
    expect(bloomAmount(bloom, 2)).toBeCloseTo(0.5);
    bloom = stepBloom(bloom, 5, 2);
    expect(bloomAmount(bloom, 2)).toBe(1);
    expect(bloom.growing).toEqual([]);
    expect(bloomAmount(bloom, 1)).toBe(0);
  });

  it('does not grow a zone that was never started', () => {
    const bloom = stepBloom(createBloom([1]), 1, 2);
    expect(bloomAmount(bloom, 1)).toBe(0);
  });

  it('ignores starting an unknown, growing or fully bloomed zone', () => {
    const bloom = createBloom([1]);
    expect(startBloom(bloom, 9)).toBe(bloom);
    const growing = startBloom(bloom, 1);
    expect(startBloom(growing, 1)).toBe(growing);
    const done = stepBloom(growing, 10, 2);
    expect(startBloom(done, 1)).toBe(done);
  });

  it('returns the same bloom when nothing is growing, and never mutates', () => {
    const bloom = createBloom([1]);
    expect(stepBloom(bloom, 1, 2)).toBe(bloom);
    const growing = startBloom(bloom, 1);
    stepBloom(growing, 1, 2);
    expect(bloomAmount(growing, 1)).toBe(0);
  });
});
