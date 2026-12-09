// The game's one link to the server (Plan 3 note, section 7). begin() asks for a server run when a
// dive starts; send() puts a video or finish event in the queue and sends the queue in order;
// ping() keeps the run's last_seen_at fresh. What does not get through waits in localStorage and
// goes again after config.net.retryDelaysSec and on the next load (resume()). onDelivered(item,
// answer) hears every event the server answered, so the game can show a finish's rank whenever it
// arrives. Never throws: the game stays playable whatever the server does.
import { enqueue, flushQueue, loadQueue, saveQueue } from './queue.js';

// What a finish answer means for the End card: ranked (with rank, null for a hidden player, the
// best score, and previousRank, the rank before this finish counted, null without one or from a
// server older than Plan 4c), flagged by the run checks, or refused (a 4xx: unknown run, run
// flagged).
export function finishOutcome(answer) {
  if (answer.status === 200 && answer.body?.status === 'finished') {
    return { state: 'ranked', rank: answer.body.rank ?? null, bestScore: answer.body.bestScore, previousRank: answer.body.previousRank ?? null };
  }
  if (answer.status === 200 && answer.body?.status === 'flagged') return { state: 'flagged' };
  return { state: 'refused' };
}

// net: config.net. api: src/net/api.js. storage: localStorage or null.
export function createReporter({ api, storage, net, onDelivered = () => {}, setTimer = setTimeout, clearTimer = clearTimeout }) {
  const key = net.storageKeys.queue;
  let queue = loadQueue(storage, key);
  let flushing = null;
  let retryTimer = null;
  // Retries since the last delivery: the first waits retryDelaysSec[0], the next [1], ..., the
  // last delay then repeats. Sends in between do not lengthen the wait.
  let retries = 0;

  function scheduleRetry() {
    if (retryTimer !== null) return;
    const delays = net.retryDelaysSec;
    retryTimer = setTimer(() => {
      retryTimer = null;
      retries += 1;
      flush();
    }, delays[Math.min(retries, delays.length - 1)] * 1000);
  }

  async function runFlush() {
    while (queue.length > 0) {
      const result = await flushQueue(queue, (item) => api.sendEvent(item.runId, item.event));
      const done = new Set(result.delivered.map((entry) => entry.item));
      queue = queue.filter((item) => !done.has(item));
      saveQueue(storage, key, queue);
      for (const { item, answer } of result.delivered) onDelivered(item, answer);
      if (result.queue.length > 0) {
        scheduleRetry();
        return;
      }
      retries = 0;
    }
  }

  // One flush at a time; a call during a flush shares it (the flush also sends what was added).
  function flush() {
    if (!flushing) {
      flushing = runFlush().finally(() => {
        flushing = null;
      });
    }
    return flushing;
  }

  return {
    // Asks for a server run for the session's player (Plan 4: the cookie says who; the body is
    // {}). Resolves { runId, refused }: runId for an online dive, else null for a practice run;
    // refused names why the server said no ('auth': no valid session any more, 'no-team',
    // 'closed'), null when it could not be reached.
    async begin() {
      const answer = await api.startRun();
      if (answer.status === 201 && answer.body?.runId) return { runId: answer.body.runId, refused: null };
      const refused = [401, 403].includes(answer.status) && ['auth', 'no-team', 'closed'].includes(answer.body?.error) ? answer.body.error : null;
      return { runId: null, refused };
    },
    // Resolves true when this event got through now, false when it waits for a retry.
    async send(runId, event) {
      const item = { runId, event };
      queue = enqueue(queue, item, net.maxQueue);
      saveQueue(storage, key, queue);
      await flush();
      return !queue.includes(item);
    },
    // Straight to the server, never queued: a lost ping only shortens the time played.
    ping(runId) {
      return api.sendEvent(runId, { type: 'ping' });
    },
    // On load: sends what an earlier visit left in the queue.
    resume: () => flush(),
    pending: () => queue.length,
    dispose() {
      clearTimer(retryTimer);
      retryTimer = null;
    },
  };
}
