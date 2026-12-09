import { describe, it, expect } from 'vitest';
import { config } from '../../shared/config.js';
import { createReporter, finishOutcome } from '../../src/net/reporter.js';
import { loadQueue } from '../../src/net/queue.js';
import { fakeStorage } from './fake-storage.js';

const KEY = config.net.storageKeys.queue;
const finish = { type: 'finish', score: 6450, breakdown: { pestHits: 31, pestTouches: 2, eggs: 2 } };

// A fake server: `answers` is a list of answers (or functions of the request) used in order;
// once it runs out every call answers status 0 (the network is down).
function fakeApi(answers = []) {
  const calls = [];
  const next = (request) => {
    const answer = answers.shift() ?? { status: 0, body: null };
    return Promise.resolve(typeof answer === 'function' ? answer(request) : answer);
  };
  return {
    calls,
    answers,
    startRun: (body) => {
      calls.push(['start', body]);
      return next(body);
    },
    sendEvent: (runId, event) => {
      calls.push([runId, event.type, event.piece ?? event.score ?? null]);
      return next(event);
    },
  };
}

function fakeTimers() {
  const pending = [];
  return {
    pending,
    setTimer: (fn, ms) => {
      pending.push({ fn, ms });
      return pending.length;
    },
    clearTimer: () => {},
    // Runs the oldest timer.
    fire: () => pending.shift().fn(),
  };
}

function reporter({ api, storage = fakeStorage(), delivered = [], timers = fakeTimers() }) {
  return createReporter({ api, storage, net: config.net, onDelivered: (item, answer) => delivered.push([item.event.type, answer.status]), setTimer: timers.setTimer, clearTimer: timers.clearTimer });
}

describe('finishOutcome', () => {
  it('reads a ranked, a flagged and a refused finish', () => {
    expect(finishOutcome({ status: 200, body: { status: 'finished', rank: 12, bestScore: 6450, previousRank: 18 } })).toEqual({ state: 'ranked', rank: 12, bestScore: 6450, previousRank: 18 });
    // An answer without previousRank (a server before Plan 4c, or a first dive) reads null.
    expect(finishOutcome({ status: 200, body: { status: 'finished', rank: 12, bestScore: 6450 } })).toEqual({ state: 'ranked', rank: 12, bestScore: 6450, previousRank: null });
    expect(finishOutcome({ status: 200, body: { status: 'finished', rank: null, bestScore: 6450, previousRank: null } })).toEqual({ state: 'ranked', rank: null, bestScore: 6450, previousRank: null });
    expect(finishOutcome({ status: 200, body: { status: 'flagged', reason: 'short-run' } })).toEqual({ state: 'flagged' });
    expect(finishOutcome({ status: 409, body: { error: 'state' } })).toEqual({ state: 'refused' });
  });
});

describe('createReporter', () => {
  it('starts a run for the session player with an empty body', async () => {
    const api = fakeApi([{ status: 201, body: { runId: 'r1' } }]);
    expect(await reporter({ api }).begin()).toEqual({ runId: 'r1', refused: null });
    expect(api.calls).toEqual([['start', undefined]]);
  });

  it('plays a practice run when the start fails, saying why when the server refused', async () => {
    expect(await reporter({ api: fakeApi() }).begin()).toEqual({ runId: null, refused: null });
    expect(await reporter({ api: fakeApi([{ status: 404, body: null }]) }).begin()).toEqual({ runId: null, refused: null });
    expect(await reporter({ api: fakeApi([{ status: 401, body: { error: 'auth' } }]) }).begin()).toEqual({ runId: null, refused: 'auth' });
    expect(await reporter({ api: fakeApi([{ status: 403, body: { error: 'no-team' } }]) }).begin()).toEqual({ runId: null, refused: 'no-team' });
    expect(await reporter({ api: fakeApi([{ status: 403, body: { error: 'closed' } }]) }).begin()).toEqual({ runId: null, refused: 'closed' });
    expect(await reporter({ api: fakeApi([{ status: 500, body: { error: 'server' } }]) }).begin()).toEqual({ runId: null, refused: null });
  });

  it('sends events in order and reports each answer', async () => {
    const api = fakeApi([{ status: 200, body: { ok: true, videosWatched: 1 } }, { status: 200, body: { status: 'finished', rank: 1, bestScore: 6450 } }]);
    const delivered = [];
    const net = reporter({ api, delivered });
    expect(await net.send('r1', { type: 'video', piece: 1 })).toBe(true);
    expect(await net.send('r1', finish)).toBe(true);
    expect(api.calls).toEqual([
      ['r1', 'video', 1],
      ['r1', 'finish', 6450],
    ]);
    expect(delivered).toEqual([
      ['video', 200],
      ['finish', 200],
    ]);
    expect(net.pending()).toBe(0);
  });

  it('keeps what does not get through, in localStorage, and retries on the configured delays', async () => {
    const api = fakeApi();
    const storage = fakeStorage();
    const timers = fakeTimers();
    const delivered = [];
    const net = reporter({ api, storage, timers, delivered });
    expect(await net.send('r1', { type: 'video', piece: 5 })).toBe(false);
    expect(await net.send('r1', finish)).toBe(false);
    expect(net.pending()).toBe(2);
    expect(loadQueue(storage, KEY).map((item) => item.event.type)).toEqual(['video', 'finish']);
    // The finish never overtakes the video: each try stops at the first event that fails.
    expect(api.calls).toEqual([
      ['r1', 'video', 5],
      ['r1', 'video', 5],
    ]);
    expect(timers.pending.map((timer) => timer.ms)).toEqual([config.net.retryDelaysSec[0] * 1000]);
    // The retry fails too: the next delay.
    timers.fire();
    await new Promise((resolve) => setTimeout(resolve, 0));
    expect(timers.pending.map((timer) => timer.ms)).toEqual([config.net.retryDelaysSec[1] * 1000]);
    // The server is back: both go, in order.
    api.answers.push({ status: 200, body: { ok: true, videosWatched: 5 } }, { status: 200, body: { status: 'finished', rank: 3, bestScore: 6450 } });
    timers.fire();
    await new Promise((resolve) => setTimeout(resolve, 0));
    expect(delivered).toEqual([
      ['video', 200],
      ['finish', 200],
    ]);
    expect(net.pending()).toBe(0);
    expect(storage.data.has(KEY)).toBe(false);
  });

  it('waits longer after each failed retry, then repeats the last delay', async () => {
    const timers = fakeTimers();
    const net = reporter({ api: fakeApi(), timers });
    await net.send('r1', finish);
    const waits = [];
    for (let i = 0; i < 6; i += 1) {
      waits.push(timers.pending[0].ms / 1000);
      timers.fire();
      await new Promise((resolve) => setTimeout(resolve, 0));
    }
    expect(waits).toEqual([5, 15, 30, 60, 60, 60]);
    expect(net.pending()).toBe(1);
  });

  it('drops an event the server refuses with a 4xx instead of retrying it forever', async () => {
    const delivered = [];
    const net = reporter({ api: fakeApi([{ status: 409, body: { error: 'state' } }]), delivered });
    expect(await net.send('r1', finish)).toBe(true);
    expect(delivered).toEqual([['finish', 409]]);
    expect(net.pending()).toBe(0);
  });

  it('sends on load what an earlier visit left in the queue', async () => {
    const storage = fakeStorage({ [KEY]: JSON.stringify([{ runId: 'old', event: finish }]) });
    const api = fakeApi([{ status: 200, body: { status: 'finished', rank: 4, bestScore: 6450 } }]);
    const delivered = [];
    const net = reporter({ api, storage, delivered });
    expect(net.pending()).toBe(1);
    await net.resume();
    expect(api.calls).toEqual([['old', 'finish', 6450]]);
    expect(delivered).toEqual([['finish', 200]]);
  });

  it('pings straight to the server, never through the queue', async () => {
    const api = fakeApi();
    const net = reporter({ api });
    expect(await net.ping('r1')).toEqual({ status: 0, body: null });
    expect(net.pending()).toBe(0);
  });
});
