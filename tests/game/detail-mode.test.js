import { describe, it, expect } from 'vitest';
import { config } from '../../shared/config.js';
import { medianFps, decide, createSampler, detailFromUrl, detailFromStorage, saveDetail, startingDetail } from '../../src/game/detail-mode.js';
import { fakeStorage, refusingStorage } from '../net/fake-storage.js';

const detail = config.detail;
const key = detail.storageKey;
const frame = (fps) => 1 / fps;

describe('the detail sampler', () => {
  it('reads the median frame rate, so one long frame does not count', () => {
    expect(medianFps([frame(60), frame(60), frame(2), frame(60), frame(58)])).toBeCloseTo(60, 6);
    expect(medianFps([frame(30), frame(60)])).toBeCloseTo(1 / ((frame(30) + frame(60)) / 2), 6);
  });

  it('goes low under 45 fps and stays high from 45 up', () => {
    expect(detail.thresholdFps).toBe(45);
    expect(decide(Array(20).fill(frame(44.9)), detail)).toBe('low');
    expect(decide(Array(20).fill(frame(45.1)), detail)).toBe('high');
    expect(decide([frame(60), frame(60), frame(5), frame(60)], detail)).toBe('high');
  });

  it('decides once a session, after sampleSec of play, and never again', () => {
    const sampler = createSampler(detail);
    let decided = null;
    let frames = 0;
    while (decided === null && frames < 10000) {
      decided = sampler.add(frame(30));
      frames += 1;
    }
    expect(decided).toBe('low');
    expect(frames).toBeGreaterThanOrEqual(30 * detail.sampleSec);
    expect(frames).toBeLessThanOrEqual(30 * detail.sampleSec + 1);
    for (let i = 0; i < 1000; i += 1) expect(sampler.add(frame(120))).toBeNull();
    expect(sampler.decision()).toBe('low');
  });

  it('counts no frame of no time, and decides nothing before sampleSec', () => {
    const sampler = createSampler(detail);
    for (let i = 0; i < 100; i += 1) expect(sampler.add(0)).toBeNull();
    expect(sampler.add(detail.sampleSec - 0.5)).toBeNull();
    expect(sampler.decision()).toBeNull();
    expect(sampler.add(1)).toBe('low');
  });
});

describe('where the detail level comes from', () => {
  it('forces low with ?low, then takes the remembered toggle, then leaves it to the sampler', () => {
    expect(key).toBe('dh_detail');
    expect(detailFromUrl('?low')).toBe('low');
    expect(detailFromUrl('?debug&low')).toBe('low');
    expect(detailFromUrl('?debug')).toBeNull();
    const stored = fakeStorage({ [key]: 'high' });
    expect(startingDetail('?low', stored, key)).toBe('low');
    expect(startingDetail('', stored, key)).toBe('high');
    expect(startingDetail('', fakeStorage({ [key]: 'low' }), key)).toBe('low');
    expect(startingDetail('', fakeStorage(), key)).toBeNull();
    expect(detailFromStorage(fakeStorage({ [key]: 'fast' }), key)).toBeNull();
  });

  it('remembers the toggle, and shrugs off a browser that refuses storage', () => {
    const storage = fakeStorage();
    saveDetail(storage, key, 'low');
    expect(storage.data.get(key)).toBe('low');
    expect(() => saveDetail(refusingStorage, key, 'low')).not.toThrow();
    expect(detailFromStorage(refusingStorage, key)).toBeNull();
    expect(detailFromStorage(null, key)).toBeNull();
  });
});
