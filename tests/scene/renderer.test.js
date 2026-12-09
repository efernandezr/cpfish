import { describe, it, expect, vi } from 'vitest';
import { config } from '../../shared/config.js';
import { pixelRatioFor, setRendererDetail } from '../../src/scene/renderer.js';

describe('the renderer in each detail level (Plan 4b)', () => {
  it('caps the pixel ratio at 1.5, or at 1.0 in low detail', () => {
    expect(pixelRatioFor('high', 2, config.render, config.detail)).toBe(1.5);
    expect(pixelRatioFor('low', 2, config.render, config.detail)).toBe(1);
    expect(pixelRatioFor('high', 1, config.render, config.detail)).toBe(1);
    expect(pixelRatioFor('low', undefined, config.render, config.detail)).toBe(1);
  });

  it('sets the ratio on the renderer, back and forth', () => {
    const renderer = { setPixelRatio: vi.fn() };
    const win = { devicePixelRatio: 2 };
    setRendererDetail(renderer, 'low', config, win);
    setRendererDetail(renderer, 'high', config, win);
    expect(renderer.setPixelRatio.mock.calls).toEqual([[1], [1.5]]);
  });
});
