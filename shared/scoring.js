// The run's score (main spec section 11, demo design section 5.3). Written by Claude at Enrique's request and approved by him on 2026-09-30 (option 1: the floor at 0 applies to the total).
//
// counts: { videos, pestHits, pestTouches, eggs }, from the run state (src/game/run-state.js)
//   videos       videos watched to the end, 0 to 5
//   pestHits     pests popped by a torpedo
//   pestTouches  times a pest touched the sub
//   eggs         Golden Eggs found, 0 to 2 (Plan 2b; the term below was added for Enrique at his
//                request on 2026-10-01, flagged for his review)
//   rings        rings passed, 0 to 30, chain rings included (Plan 4b)
//   chainRings   the rings among them passed within config.rings.chainSec of the ring before, 0 to
//                rings - 1. A chain ring is a ring plus the bonus, so the two terms below give 25 a
//                ring and 50 a chain ring (main design 4.9). Counts from before the rings (a finish
//                from an older game) have neither and count no rings. Added by Claude on 2026-10-02
//                for the Plan 4b rings (spec 4.2), flagged for Enrique's review.
//   quizCorrect  right quiz answers, 0 to 40 (Plan 4d spec 6; counts from before the quiz have
//                none and count 0). Added by Claude on 2026-10-03, flagged for Enrique's review.
// config: the shared config; the points are config.scoring = { video, pestHit, pestTouch, goldenEgg,
//   ring, chainRing, quizCorrect } (pestTouch is negative)
// returns: the score as a whole number, never below 0
//
// The game calls this for the HUD after every scoring event and for the End card. The server
// (Plan 3) will import the same function to check submitted scores.
// Tests: tests/shared/scoring.test.js (pnpm test tests/shared/scoring.test.js)
export function scoreRun(counts, config) {
  const points = config.scoring;
  const total =
    counts.videos * points.video +
    counts.pestHits * points.pestHit +
    counts.pestTouches * points.pestTouch +
    counts.eggs * points.goldenEgg +
    (counts.rings ?? 0) * points.ring +
    (counts.chainRings ?? 0) * (points.chainRing - points.ring) +
    (counts.quizCorrect ?? 0) * points.quizCorrect;
  return Math.max(0, Math.round(total));
}
