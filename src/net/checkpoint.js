// The open dive's last counts in localStorage (partial dives, Enrique 2026-12-11, decision D3 of
// docs/plans/partial-dive-points.md): a dive that ends with no exit at all (the browser crashed, the
// phone dropped the tab without pagehide) still reaches the board on the next visit. One entry per
// server run, so two tabs never overwrite each other: { [runId]: { score, breakdown, savedAt } }.
// The live tab rewrites its entry on every score change and every heartbeat; an entry older than
// config.net.checkpointStaleSec belongs to a dive nobody is playing any more, and goes out as that
// run's finish. Pure apart from the storage it is handed; never throws.

function isEntry(value) {
  return value && Number.isInteger(value.score) && value.breakdown && typeof value.breakdown === 'object' && Number.isFinite(value.savedAt);
}

export function loadCheckpoints(storage, key) {
  try {
    const value = JSON.parse(storage?.getItem(key) ?? '{}');
    if (!value || typeof value !== 'object' || Array.isArray(value)) return {};
    return Object.fromEntries(Object.entries(value).filter(([, entry]) => isEntry(entry)));
  } catch {
    return {};
  }
}

function save(storage, key, entries) {
  try {
    if (Object.keys(entries).length === 0) storage?.removeItem(key);
    else storage?.setItem(key, JSON.stringify(entries));
  } catch {
    // Storage refused: the checkpoint lives as long as the tab.
  }
}

// Writes (or replaces) one run's entry.
export function writeCheckpoint(storage, key, runId, { score, breakdown }, now) {
  save(storage, key, { ...loadCheckpoints(storage, key), [runId]: { score, breakdown, savedAt: now } });
}

// Removes one run's entry (its finish is in the queue now, or it has nothing to save).
export function dropCheckpoint(storage, key, runId) {
  const entries = loadCheckpoints(storage, key);
  if (!(runId in entries)) return;
  delete entries[runId];
  save(storage, key, entries);
}

// The entries nobody has refreshed for staleMs, oldest first, as [{ runId, score, breakdown }],
// leaving out the run this tab plays (ownRunId, or null).
export function staleCheckpoints(entries, now, staleMs, ownRunId = null) {
  return Object.entries(entries)
    .filter(([runId, entry]) => runId !== ownRunId && now - entry.savedAt >= staleMs)
    .sort(([, a], [, b]) => a.savedAt - b.savedAt)
    .map(([runId, { score, breakdown }]) => ({ runId, score, breakdown }));
}
