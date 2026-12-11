// Run checks on finish (main design section 11, Plan 3 note section 6).
//
// ENRIQUE'S FUNCTION. The body below is Claude's baseline, written so the server works end to end;
// Enrique rewrites it as he likes. Keep the signature (api/runs/[runId]/events.js calls it), and
// rewrite tests/api/flag-run.test.js with the rules.
//
// run          the run as the server stored it: { status, startedAt, finishedAt } (Dates;
//              finishedAt is the server's clock at this finish)
// videoEvents  the run's video events from the server's own table: [{ piece, completedAt }]
// submitted    what the game sent: { score, breakdown: { pestHits, pestTouches, eggs, rings, chainRings,
//              quizCorrect } } (api/runs/[runId]/events.js gives rings, chainRings and quizCorrect 0
//              for an older game's finish)
// config       the shared config (shared/config.js); the caps come from api/_lib/limits.js
// answerEvents the run's quiz answers from the server's own table: [{ questionId, correct }] (Plan 4d;
//              an older caller may leave it out)
// returns      null for a run to rank, or one short reason:
//   'not-active'        the run is already finished or flagged
//   'missing-videos'    fewer video events than pieces
//   'short-run'         shorter than the team videos laid end to end
//   'too-many-eggs'     more Golden Eggs than the tank hides
//   'too-many-rings'    more rings than the trails hold (Plan 4b)
//   'too-many-chains'   more chain rings than the rings passed after the first (Plan 4b)
//   'too-many-hits'     more pest hits than the swarms could offer in the run's time
//   'too-many-touches'  more pest touches than one per pests.touchCooldown seconds
//   'too-many-answers'  more right quiz answers than the server's own answer events hold, or than
//                       the balloons can ask (Plan 4d)
//   'score-mismatch'    scoreRun over the server's video count and the breakdown is not the score
// A flagged run is stored but never ranked.
// Plan 4b (Claude, 2026-10-02, for the rings; flagged for Enrique's review): the two ring checks
// after the eggs, and the ring counts passed to scoreRun. The shape is his baseline's: the caps in
// order, then the score.
// Plan 4d (Claude, 2026-10-03, for the quiz; flagged for Enrique's review): the answer check after the
// touches, from the server's answer events as the videos are, and quizCorrect passed to scoreRun.
// Tests: tests/api/flag-run.test.js (pnpm test tests/api/flag-run.test.js)
import { scoreRun } from '../../shared/scoring.js';
import { minRunSeconds, runCaps } from './limits.js';

export function flagReason(run, videoEvents, submitted, config, answerEvents = []) {
  if (run.status !== 'active') return 'not-active';
  const videos = new Set(videoEvents.map((event) => event.piece)).size;
  // TODO(Enrique), partial dives (docs/plans/partial-dive-points.md): a finish with fewer videos
  // than pieces ranks now, so 'missing-videos' goes, and 'short-run' measures the run against the
  // videos it watched: minRunSeconds(config, pieceIds) takes the watched piece ids. The failing
  // tests in tests/api/flag-run.test.js ("partial dives") describe the rules.
  if (videos < config.pieces.length) return 'missing-videos';
  const durationSec = (run.finishedAt - run.startedAt) / 1000;
  if (durationSec < minRunSeconds(config)) return 'short-run';
  const caps = runCaps(config, durationSec);
  const { pestHits, pestTouches, eggs, rings, chainRings, quizCorrect = 0 } = submitted.breakdown;
  if (eggs > caps.eggs) return 'too-many-eggs';
  if (rings > caps.rings) return 'too-many-rings';
  if (chainRings > Math.min(caps.chainRings, Math.max(0, rings - 1))) return 'too-many-chains';
  if (pestHits > caps.pestHits) return 'too-many-hits';
  if (pestTouches > caps.pestTouches) return 'too-many-touches';
  const rightAnswers = answerEvents.filter((event) => event.correct).length;
  if (quizCorrect > Math.min(caps.quizCorrect, rightAnswers)) return 'too-many-answers';
  if (scoreRun({ videos, pestHits, pestTouches, eggs, rings, chainRings, quizCorrect }, config) !== submitted.score) return 'score-mismatch';
  return null;
}
