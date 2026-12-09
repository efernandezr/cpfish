import { describe, it, expect } from 'vitest';
import { createFpsMeter } from '../../src/diagnostics/fps.js';

describe('createFpsMeter', () => {
  it('reports 0 until the first window has passed', () => {
    const meter = createFpsMeter(1);
    expect(meter.sample(0.25)).toBe(0);
  });

  it('averages frames over each window', () => {
    const meter = createFpsMeter(1);
    for (let i = 0; i < 4; i += 1) meter.sample(0.25);
    expect(meter.fps).toBe(4);
    meter.sample(0.5);
    meter.sample(0.5);
    expect(meter.fps).toBe(2);
  });
});
