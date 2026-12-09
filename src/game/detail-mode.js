// Low-detail mode (Plan 4b spec 7, main design 6.8). Pure: no Three.js, no DOM; the storage is
// handed in (src/net/session.js's browserStorage()) and every call to it sits in try and catch.
//
// Three sources, in this order: ?low in the URL forces low for that load; else the level the
// player chose on the pause card, remembered under detail.storageKey; else the sampler measures the
// first detail.sampleSec of play and decides once a session: low when the median frame rate is
// under detail.thresholdFps (the median, so one long frame, a load hitch or a return from another
// tab, does not count), else high. A later dip never switches it again.

// The frame rate of the median frame duration (seconds).
export function medianFps(samples) {
  const sorted = [...samples].sort((a, b) => a - b);
  const middle = Math.floor(sorted.length / 2);
  const duration = sorted.length % 2 === 1 ? sorted[middle] : (sorted[middle - 1] + sorted[middle]) / 2;
  return 1 / duration;
}

export function decide(samples, detail) {
  return medianFps(samples) < detail.thresholdFps ? 'low' : 'high';
}

// add(dt): one frame of play, dt its real duration in seconds. Returns the decision on the frame
// that makes it ('low' or 'high'), else null; decision(): the decision so far, or null.
export function createSampler(detail) {
  const samples = [];
  let seconds = 0;
  let decision = null;
  return {
    add(dt) {
      if (decision !== null || !(dt > 0)) return null;
      samples.push(dt);
      seconds += dt;
      if (seconds < detail.sampleSec) return null;
      decision = decide(samples, detail);
      return decision;
    },
    decision: () => decision,
  };
}

// 'low' for a URL with ?low (search: location.search), else null.
export function detailFromUrl(search) {
  return new URLSearchParams(search).has('low') ? 'low' : null;
}

// The remembered toggle, 'low' or 'high', or null when there is none (or storage is refused).
export function detailFromStorage(storage, key) {
  try {
    const value = storage?.getItem(key);
    return value === 'low' || value === 'high' ? value : null;
  } catch {
    return null;
  }
}

export function saveDetail(storage, key, level) {
  try {
    storage?.setItem(key, level);
  } catch {
    // Storage refused: the toggle holds for this visit only.
  }
}

// The level a load starts with, or null when the sampler is to decide.
export function startingDetail(search, storage, key) {
  return detailFromUrl(search) ?? detailFromStorage(storage, key);
}
