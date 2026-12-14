import { describe, it, expect } from 'vitest';
import { config } from '../../shared/config.js';
import { loadingProgress, loadingDone, loadingSettings } from '../../src/game/loading.js';

const { loading } = config;

describe('loadingProgress', () => {
  it('starts empty and eases toward holdAt over the minimum time', () => {
    expect(loadingProgress(0, false, loading)).toBe(0);
    expect(loadingProgress(loading.minSec / 2, false, loading)).toBeGreaterThan(loading.holdAt / 2);
    expect(loadingProgress(loading.minSec, false, loading)).toBeCloseTo(loading.holdAt);
  });

  it('holds at holdAt while the game is not ready, however long it takes', () => {
    expect(loadingProgress(loading.minSec * 3, false, loading)).toBeCloseTo(loading.holdAt);
  });

  it('keeps easing when the game is ready early, and fills only at the minimum time', () => {
    expect(loadingProgress(1, true, loading)).toBe(loadingProgress(1, false, loading));
    expect(loadingProgress(loading.minSec - 0.01, true, loading)).toBeLessThan(1);
    expect(loadingProgress(loading.minSec, true, loading)).toBe(1);
  });

  it('never goes back as time passes, ready or not', () => {
    for (const ready of [false, true]) {
      let last = 0;
      for (let t = 0; t <= loading.minSec * 2; t += 0.05) {
        const progress = loadingProgress(t, ready, loading);
        expect(progress).toBeGreaterThanOrEqual(last);
        expect(progress).toBeLessThanOrEqual(1);
        last = progress;
      }
    }
  });
});

describe('loadingDone', () => {
  it('needs both the minimum time and the first frame', () => {
    expect(loadingDone(loading.minSec, false, loading)).toBe(false);
    expect(loadingDone(loading.minSec - 0.1, true, loading)).toBe(false);
    expect(loadingDone(loading.minSec, true, loading)).toBe(true);
  });
});

describe('loadingSettings', () => {
  it('keeps the settings on a normal load', () => {
    expect(loadingSettings(loading, false)).toBe(loading);
  });

  it('back from the team page: no minimum, the short fade, done at the first frame', () => {
    const quick = loadingSettings(loading, true);
    expect(quick).toEqual({ ...loading, minSec: 0, fadeSec: loading.returnFadeSec });
    expect(loadingDone(0, false, quick)).toBe(false);
    expect(loadingDone(0, true, quick)).toBe(true);
    expect(loading.minSec).toBe(5);
  });
});
