import { describe, it, expect } from 'vitest';
import { createWatchGuard } from '../../src/ui/watch-guard.js';

function watch(guard, until) {
  for (let t = 0.25; t <= until + 1e-9; t += 0.25) guard.onTimeUpdate(t);
}

describe('createWatchGuard', () => {
  it('follows continuous playback to the end', () => {
    const guard = createWatchGuard();
    watch(guard, 8);
    expect(guard.maxWatched).toBeCloseTo(8);
    expect(guard.isFullyWatched(8)).toBe(true);
  });

  it('is not fully watched when playback stopped early', () => {
    const guard = createWatchGuard();
    watch(guard, 6);
    expect(guard.isFullyWatched(8)).toBe(false);
  });

  it('does not credit a jump forward', () => {
    const guard = createWatchGuard();
    guard.onTimeUpdate(0.25);
    guard.onTimeUpdate(6);
    expect(guard.maxWatched).toBeCloseTo(0.25);
  });

  it('snaps a forward seek back to the furthest watched time', () => {
    const guard = createWatchGuard();
    watch(guard, 2);
    expect(guard.onSeeking(6)).toBeCloseTo(2);
  });

  it('allows seeking backward', () => {
    const guard = createWatchGuard();
    watch(guard, 2);
    expect(guard.onSeeking(0.5)).toBeNull();
  });

  it('is never fully watched with an unknown duration', () => {
    const guard = createWatchGuard();
    watch(guard, 8);
    expect(guard.isFullyWatched(NaN)).toBe(false);
    expect(guard.isFullyWatched(Infinity)).toBe(false);
    expect(guard.isFullyWatched(0)).toBe(false);
  });
});
