// Events waiting for the server (Plan 3 note, section 7): a list of { runId, event } in the order
// the game made them, kept in localStorage under one key so a closed tab's events go out on the
// next load. Pure apart from the storage it is handed: every function returns a new list.

// An answer the server gave (any 2xx or 4xx but 408 and 429) delivers the event: a 4xx will never
// change on a resend, so it is dropped too. No answer (status 0), a timeout or a 5xx keeps it.
export function isDelivered(status) {
  return status >= 200 && status < 500 && status !== 408 && status !== 429;
}

// Adds an item ({ runId, event }) at the end, keeping at most `max` (the oldest go first).
export function enqueue(queue, item, max = Infinity) {
  const next = [...queue, item];
  return next.length > max ? next.slice(next.length - max) : next;
}

// Sends the queue in order with send(item), which resolves { status, body }. Stops at the first
// event that does not get through and keeps it and everything after it, so a run's finish never
// overtakes its videos. Returns { queue, delivered: [{ item, answer }] }.
export async function flushQueue(queue, send) {
  const delivered = [];
  let index = 0;
  while (index < queue.length) {
    const item = queue[index];
    const answer = await send(item);
    if (!isDelivered(answer.status)) break;
    delivered.push({ item, answer });
    index += 1;
  }
  return { queue: queue.slice(index), delivered };
}

function isItem(value) {
  return value && typeof value.runId === 'string' && value.event && typeof value.event.type === 'string';
}

export function loadQueue(storage, key) {
  try {
    const value = JSON.parse(storage?.getItem(key) ?? '[]');
    return Array.isArray(value) ? value.filter(isItem) : [];
  } catch {
    return [];
  }
}

export function saveQueue(storage, key, queue) {
  try {
    if (queue.length === 0) storage?.removeItem(key);
    else storage?.setItem(key, JSON.stringify(queue));
  } catch {
    // Storage refused: the queue lives as long as the tab.
  }
}
