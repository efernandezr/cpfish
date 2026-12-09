// Ring trails (Plan 4b spec 4.1; main design 4.5 and 4.9). Pure: no Three.js, no DOM.
//
// Five trails of six rings lead from just in front of the spawn toward the five zones, so the rings
// double as directions. Trail k (the zone config.zones[k - 1]) is a quadratic curve from the start,
// rings.startAhead in front of the spawn (the sub faces -Z there), to its end, rings.endShort short
// of the zone's center on the straight line from the start. The curve's control point is that
// line's middle pulled rings.bend to the side, left for trails 1, 3 and 5 and right for 2 and 4, so
// the five fan out. The rings sit at t = 1/6, 2/6, ..., 1 along it (the start holds none: all five
// trails share it), and the height follows one wave between rings.heights.min and max,
// y = middle + half * sin(2 PI t), so a trail rises once and dives once. A ring faces along its
// trail: yaw in the models' convention (yaw 0 faces -Z, forward is (-sin yaw, -cos yaw)).
//
// A ring is passed when the sub comes within rings.passRadius of its center, from any side (a
// target, not a gate), once per run. It is a chain ring when it comes within rings.chainSec of the
// ring passed before it; the first ring of a run never is (src/game/run-state.js, passRing).
import { passRing } from './run-state.js';

// The 30 rings, in a stable order: trail 1's six, then trail 2's, ... Each { id (1 to 30), trail
// (the zone id), index (0 to 5 along the trail), position { x, y, z }, yaw }.
export function ringTrails(config) {
  const { rings, sub, zones } = config;
  const start = { x: sub.spawn.x, z: sub.spawn.z - rings.startAhead };
  const middle = (rings.heights.min + rings.heights.max) / 2;
  const half = (rings.heights.max - rings.heights.min) / 2;
  const list = [];
  zones.slice(0, rings.trails).forEach((zone, k) => {
    const length = Math.hypot(zone.x - start.x, zone.z - start.z);
    const along = { x: (zone.x - start.x) / length, z: (zone.z - start.z) / length };
    const end = { x: zone.x - along.x * rings.endShort, z: zone.z - along.z * rings.endShort };
    // Left of a heading (x, z) is (z, -x); trails 1, 3 and 5 bend left, 2 and 4 right.
    const side = k % 2 === 0 ? 1 : -1;
    const control = {
      x: (start.x + end.x) / 2 + side * rings.bend * along.z,
      z: (start.z + end.z) / 2 - side * rings.bend * along.x,
    };
    for (let index = 0; index < rings.perTrail; index += 1) {
      const t = (index + 1) / rings.perTrail;
      const u = 1 - t;
      const x = u * u * start.x + 2 * u * t * control.x + t * t * end.x;
      const z = u * u * start.z + 2 * u * t * control.z + t * t * end.z;
      // The curve's direction at t (its derivative), for the ring's facing.
      const dx = 2 * u * (control.x - start.x) + 2 * t * (end.x - control.x);
      const dz = 2 * u * (control.z - start.z) + 2 * t * (end.z - control.z);
      list.push({
        id: k * rings.perTrail + index + 1,
        trail: zone.id,
        index,
        position: { x, y: middle + half * Math.sin(2 * Math.PI * t), z },
        yaw: Math.atan2(-dx, -dz),
      });
    }
  });
  return list;
}

function distance(a, b) {
  return Math.hypot(a.x - b.x, a.y - b.y, a.z - b.z);
}

// The ring the sub just reached, passed at `time` (the tank's seconds): { run (the new run state),
// points (config.scoring.ring, or chainRing for a chain ring), chain }, or null when the run had
// passed it already. The rule itself lives in passRing (src/game/run-state.js).
export function ringPass(run, ring, time, config) {
  if (run.finished || run.passedRings.includes(ring.id)) return null;
  const next = passRing(run, ring.id, time, config);
  const chain = next.counts.chainRings > run.counts.chainRings;
  return { run: next, points: chain ? config.scoring.chainRing : config.scoring.ring, chain };
}

// passed: the ring ids already passed this run. Returns the first ring not yet passed within
// passRadius of the sub, or null. The rings stand far enough apart (tests/game/rings.test.js) that
// the sub never reaches two in one frame.
export function checkRings(passed, rings, subPosition, passRadius) {
  return rings.find((ring) => !passed.includes(ring.id) && distance(subPosition, ring.position) <= passRadius) ?? null;
}
