// Tracks how far a video has really been watched, so skipping ahead never counts.
// `tolerance` absorbs the normal gap between timeupdate events (about 0.25 s).

export function createWatchGuard({ tolerance = 0.75 } = {}) {
  let maxWatched = 0;
  return {
    onTimeUpdate(time) {
      if (time <= maxWatched + tolerance) maxWatched = Math.max(maxWatched, time);
      return maxWatched;
    },
    // Returns the time to jump back to, or null when the seek is allowed (backward or tiny).
    onSeeking(time) {
      return time > maxWatched + tolerance ? maxWatched : null;
    },
    isFullyWatched(duration) {
      return Number.isFinite(duration) && duration > 0 && maxWatched >= duration - tolerance;
    },
    get maxWatched() {
      return maxWatched;
    },
  };
}
