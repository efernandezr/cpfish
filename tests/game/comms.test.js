import { describe, it, expect } from 'vitest';
import { createComms, newDive, receiveEvents, stepComms, defaultComms } from '../../src/game/comms.js';

const started = { type: 'started', name: 'Diego Herrera', at: '2026-12-07T10:00:00.000Z' };
const finished = { type: 'finished', name: 'Lucia Romero', score: 6900, at: '2026-12-07T10:02:00.000Z' };
const rank = { type: 'rank', rank: 3, at: '2026-12-07T10:03:00.000Z' };
const HOLD = 6;

describe('comms', () => {
  it('shows nothing with no events: the default line', () => {
    const { state, show } = stepComms(createComms(), 10, HOLD);
    expect(show).toBeNull();
    expect(state).toEqual(createComms());
  });

  it('shows the newest event first and holds it for holdSec, then the next, then the default', () => {
    let state = receiveEvents(createComms(), [finished, started]);
    let step = stepComms(state, 10, HOLD);
    expect(step.show).toBe(finished);
    step = stepComms(step.state, 15.9, HOLD);
    expect(step.show).toBe(finished);
    step = stepComms(step.state, 16, HOLD);
    expect(step.show).toBe(started);
    step = stepComms(step.state, 22, HOLD);
    expect(step.show).toBeNull();
    expect(step.state.pending).toEqual([]);
    expect(step.state.showing).toBeNull();
  });

  it('never shows an event twice, however often the server repeats it', () => {
    let state = receiveEvents(createComms(), [started]);
    state = stepComms(state, 0, HOLD).state;
    state = stepComms(state, 7, HOLD).state;
    state = receiveEvents(state, [started]);
    expect(state.pending).toEqual([]);
    expect(stepComms(state, 8, HOLD).show).toBeNull();
    // A new event beside the old one queues alone, newest first.
    state = receiveEvents(state, [rank, finished, started]);
    expect(state.pending).toEqual([rank, finished]);
  });

  it('keeps the event showing when more arrive, and sorts the queue newest first', () => {
    let state = receiveEvents(createComms(), [started]);
    const first = stepComms(state, 0, HOLD);
    state = receiveEvents(first.state, [rank, finished]);
    expect(stepComms(state, 3, HOLD).show).toBe(started);
    expect(state.pending).toEqual([rank, finished]);
  });

  it('receiving the same list again returns the same state object', () => {
    const state = receiveEvents(createComms(), [started]);
    expect(receiveEvents(state, [started])).toBe(state);
  });

  it('a new dive keeps what was seen, but empties the pending queue and clears the line showing (Plan 4f)', () => {
    let state = receiveEvents(createComms(), [started, finished]);
    state = stepComms(state, 0, HOLD).state;
    const fresh = newDive(state);
    expect(fresh.seen).toEqual(state.seen);
    expect(fresh.pending).toEqual([]);
    expect(fresh.showing).toBeNull();
    // The dive that ended already saw these events, so the new dive never shows them again.
    expect(receiveEvents(fresh, [started, finished]).pending).toEqual([]);
  });
});

describe('defaultComms', () => {
  const drupal = { id: 't2', name: 'Drupal', nickname: null };
  const gauchos = { id: 't1', name: 'DM Argentina', nickname: 'Los Gauchos', rank: 4, average: 5120, behind: { team: drupal, points: 180 } };

  it('reads the dive first: a guest, then a practice dive', () => {
    expect(defaultComms({ guest: true, mode: 'online' }, gauchos)).toEqual({ kind: 'guest' });
    expect(defaultComms({ guest: false, mode: 'practice' }, gauchos)).toEqual({ kind: 'practice' });
  });

  it('then the team: none, unranked, the top team, or the gap to the team above', () => {
    expect(defaultComms({ guest: false, mode: 'online' }, null)).toEqual({ kind: 'no-team' });
    expect(defaultComms({ guest: false, mode: 'starting' }, { ...gauchos, rank: null, behind: { finishersNeeded: 1 } })).toEqual({ kind: 'needs', team: { ...gauchos, rank: null, behind: { finishersNeeded: 1 } }, count: 1 });
    expect(defaultComms({ guest: false, mode: 'online' }, { ...gauchos, rank: 1, behind: null })).toEqual({ kind: 'top' });
    expect(defaultComms({ guest: false, mode: 'online' }, gauchos)).toEqual({ kind: 'gap', gap: 180, next: drupal });
  });
});
