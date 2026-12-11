// What the server accepts, and the caps it checks a finish against (Plan 3 note, section 3). Every
// number comes from shared/config.js, so a change there (the real video lengths, more eggs) needs
// no change here. The name rules live in shared/names.js (the Register screen uses them too).
// Pure: no pg, no DOM.

// The watched team videos laid end to end: a run shorter than this cannot have watched them.
// pieceIds: the pieces the run watched (the server's own video events; a repeat counts once). Left
// out, every piece counts (the full dive). A partial dive (Enrique, 2026-12-11) passes only the
// pieces it watched, so a dive left after two videos needs only those two lengths.
export function minRunSeconds(config, pieceIds = null) {
  const watched = pieceIds === null ? null : new Set(pieceIds);
  return config.pieces.filter((piece) => watched === null || watched.has(piece.id)).reduce((sum, piece) => sum + piece.durationSec, 0);
}

// The most of each count a run of durationSec (the server's own clock) can honestly reach:
//   videos       one per piece
//   eggs         one per Golden Egg
//   pestHits     every swarm's first pests.perSwarm, plus the one each swarm regrows every
//                pests.regrowSec (src/game/pests.js); one swarm per piece
//   pestTouches  one every pests.touchCooldown seconds
//   rings        every ring of the trails, rings.trails x rings.perTrail (Plan 4b)
//   chainRings   every ring but the first of a run, which is never a chain ring (Plan 4b)
//   quizCorrect  every question every balloon can hold, quiz.maxPerBalloon x the balloons (Plan 4d;
//                the finish check also compares the count with the run's own answer events)
// The counts stop growing at server.maxRunSec, so a run left open past that earns no more.
export function runCaps(config, durationSec) {
  const seconds = Math.min(Math.max(0, durationSec), config.server.maxRunSec);
  const swarms = config.pieces.length;
  return {
    videos: config.pieces.length,
    eggs: config.eggs.length,
    pestHits: swarms * (config.pests.perSwarm + Math.floor(seconds / config.pests.regrowSec)),
    pestTouches: Math.floor(seconds / config.pests.touchCooldown),
    rings: config.rings.trails * config.rings.perTrail,
    chainRings: config.rings.trails * config.rings.perTrail - 1,
    quizCorrect: config.quiz.maxPerBalloon * config.quiz.balloons.length,
  };
}
