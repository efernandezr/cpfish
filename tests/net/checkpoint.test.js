import { describe, it, expect } from 'vitest';
import { fakeStorage as createFakeStorage, refusingStorage } from './fake-storage.js';
import { dropCheckpoint, loadCheckpoints, staleCheckpoints, writeCheckpoint } from '../../src/net/checkpoint.js';

const KEY = 'deep-harvest-checkpoint';
const breakdown = { pestHits: 4, pestTouches: 0, eggs: 1, rings: 2, chainRings: 1, quizCorrect: 0 };

describe('dive checkpoints (partial dives, decision D3)', () => {
  it('keeps one entry per run and replaces a run\'s own entry', () => {
    const storage = createFakeStorage();
    writeCheckpoint(storage, KEY, 'run-a', { score: 1450, breakdown }, 1000);
    writeCheckpoint(storage, KEY, 'run-b', { score: 200, breakdown }, 2000);
    writeCheckpoint(storage, KEY, 'run-a', { score: 1500, breakdown }, 3000);
    expect(loadCheckpoints(storage, KEY)).toEqual({
      'run-a': { score: 1500, breakdown, savedAt: 3000 },
      'run-b': { score: 200, breakdown, savedAt: 2000 },
    });
  });

  it('drops a run\'s entry and removes the key once empty', () => {
    const storage = createFakeStorage();
    writeCheckpoint(storage, KEY, 'run-a', { score: 1450, breakdown }, 1000);
    dropCheckpoint(storage, KEY, 'run-b');
    expect(Object.keys(loadCheckpoints(storage, KEY))).toEqual(['run-a']);
    dropCheckpoint(storage, KEY, 'run-a');
    expect(storage.getItem(KEY)).toBeNull();
  });

  it('reads broken or foreign storage as no checkpoints', () => {
    const storage = createFakeStorage();
    storage.setItem(KEY, 'not json');
    expect(loadCheckpoints(storage, KEY)).toEqual({});
    storage.setItem(KEY, JSON.stringify([1, 2]));
    expect(loadCheckpoints(storage, KEY)).toEqual({});
    storage.setItem(KEY, JSON.stringify({ good: { score: 5, breakdown, savedAt: 1 }, bad: { score: 'x' } }));
    expect(Object.keys(loadCheckpoints(storage, KEY))).toEqual(['good']);
    expect(loadCheckpoints(null, KEY)).toEqual({});
    expect(loadCheckpoints(refusingStorage, KEY)).toEqual({});
    expect(() => writeCheckpoint(refusingStorage, KEY, 'run-a', { score: 1, breakdown }, 1)).not.toThrow();
  });

  it('hands over the entries nobody refreshed for staleMs, oldest first, never the own run', () => {
    const entries = {
      fresh: { score: 1, breakdown, savedAt: 9000 },
      old: { score: 2, breakdown, savedAt: 1000 },
      older: { score: 3, breakdown, savedAt: 500 },
      own: { score: 4, breakdown, savedAt: 0 },
    };
    expect(staleCheckpoints(entries, 10000, 5000, 'own')).toEqual([
      { runId: 'older', score: 3, breakdown },
      { runId: 'old', score: 2, breakdown },
    ]);
    expect(staleCheckpoints(entries, 10000, 5000).map((entry) => entry.runId)).toEqual(['own', 'older', 'old']);
  });
});
