// The loading screen's bar (Task 15). Pure: no DOM, no timers. The bar eases out toward
// `holdAt` over `minSec`, holds there while the game is still getting ready, and fills once both
// the minimum time has passed and the game has drawn its first frame (`ready`).

export function loadingDone(elapsedSec, ready, { minSec }) {
  return ready && elapsedSec >= minSec;
}

// 0 to 1, never going back.
export function loadingProgress(elapsedSec, ready, loading) {
  if (loadingDone(elapsedSec, ready, loading)) return 1;
  const t = loading.minSec > 0 ? Math.min(Math.max(elapsedSec / loading.minSec, 0), 1) : 1;
  return loading.holdAt * (1 - (1 - t) * (1 - t));
}

// After a language change the page reloads at once: the bar skips its minimum time.
export function loadingAfter(loading, skipMinimum) {
  return skipMinimum ? { ...loading, minSec: 0 } : loading;
}
