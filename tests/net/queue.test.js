import { describe, it, expect } from 'vitest';
import { enqueue, flushQueue, isDelivered, loadQueue, saveQueue } from '../../src/net/queue.js';
import { fakeStorage, refusingStorage } from './fake-storage.js';

const KEY = 'deep-harvest-queue';
const video = (piece) => ({ type: 'video', piece });

describe('queue', () => {
  it('keeps events in the order they were made, dropping the oldest past the cap', () => {
    let queue = [];
    queue = enqueue(queue, { runId: 'r1', event: video(1) });
    queue = enqueue(queue, { runId: 'r1', event: video(2) });
    expect(queue).toEqual([
      { runId: 'r1', event: video(1) },
      { runId: 'r1', event: video(2) },
    ]);
    expect(enqueue(queue, { runId: 'r2', event: video(3) }, 2).map((item) => item.event.piece)).toEqual([2, 3]);
  });

  it('counts any 2xx or 4xx answer as delivered, but not 408, 429, 5xx or no answer', () => {
    for (const status of [200, 201, 400, 404, 409]) expect(isDelivered(status), String(status)).toBe(true);
    for (const status of [0, 408, 429, 500, 503]) expect(isDelivered(status), String(status)).toBe(false);
  });

  it('sends in order and drops what got through', async () => {
    const sent = [];
    const queue = [
      { runId: 'r1', event: video(1) },
      { runId: 'r1', event: { type: 'finish', score: 5000, breakdown: { pestHits: 0, pestTouches: 0, eggs: 0 } } },
    ];
    const result = await flushQueue(queue, async (item) => {
      sent.push(item.event.type);
      return { status: 200, body: { ok: true } };
    });
    expect(sent).toEqual(['video', 'finish']);
    expect(result.queue).toEqual([]);
    expect(result.delivered.map((entry) => entry.item.event.type)).toEqual(['video', 'finish']);
    expect(result.delivered[1].answer).toEqual({ status: 200, body: { ok: true } });
  });

  it('stops at the first event that does not get through and keeps it and the rest', async () => {
    const queue = [
      { runId: 'r1', event: video(1) },
      { runId: 'r1', event: video(2) },
      { runId: 'r1', event: video(3) },
    ];
    const answers = [{ status: 200, body: {} }, { status: 0, body: null }];
    const sent = [];
    const result = await flushQueue(queue, async (item) => {
      sent.push(item.event.piece);
      return answers.shift();
    });
    expect(sent).toEqual([1, 2]);
    expect(result.queue).toEqual(queue.slice(1));
    expect(result.delivered).toHaveLength(1);
    expect(queue).toHaveLength(3);
  });

  it('survives a reload in localStorage, and clears the key when empty', () => {
    const storage = fakeStorage();
    const queue = enqueue([], { runId: 'r1', event: video(4) });
    saveQueue(storage, KEY, queue);
    expect(loadQueue(storage, KEY)).toEqual(queue);
    saveQueue(storage, KEY, []);
    expect(storage.data.has(KEY)).toBe(false);
  });

  it('reads a broken entry as empty and never throws when storage is refused', () => {
    expect(loadQueue(fakeStorage({ [KEY]: 'nope' }), KEY)).toEqual([]);
    expect(loadQueue(fakeStorage({ [KEY]: '[{"runId":1},{"runId":"r","event":{"type":"ping"}}]' }), KEY)).toEqual([{ runId: 'r', event: { type: 'ping' } }]);
    expect(loadQueue(refusingStorage, KEY)).toEqual([]);
    expect(() => saveQueue(refusingStorage, KEY, enqueue([], { runId: 'r', event: video(1) }))).not.toThrow();
  });
});
