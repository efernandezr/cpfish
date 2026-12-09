import { subSpheres, pushSphereOut } from './collision.js';
import { add, sub as minus, scale, dot, length } from './math.js';
import { clampToTank } from './tank.js';

// Guard swarms (demo design section 5.1). Pure: no Three.js, no DOM; every function returns
// new objects and never mutates its input.
//
// Each unfound piece has a swarm of pests.perSwarm pests circling within pests.guardRadius of
// it. When the sub comes within pests.alertRadius of the piece, the swarm steers onto the line
// between the sub and the piece to block the way, at up to pests.maxSpeed, never farther than
// pests.leash from its piece. A pest that touches the sub reports a touch (at most once per
// pests.touchCooldown seconds per pest) and bounces away. A swarm with missing pests regrows
// one every pests.regrowSec while its piece is unfound; a found piece's swarm scatters, fades
// out over pests.scatterSec and never returns, until reviveSwarms (Plan 4c, the bonus dive) marks
// every swarm unfound again so it regrows from nothing on the same timer. Pests never enter a
// collider; they pass through
// kelp and fish, which have none. stepPests takes optional `tank` and `floor` (config.tank and
// config.floor); when given, a guarding pest also stays inside the tank box, the same way the
// sub and the fish schools do (src/game/tank.js, clampToTank).

function clampToLeash(point, center, leash) {
  const offset = minus(point, center);
  const distance = length(offset);
  return distance <= leash ? point : add(center, scale(offset, leash / distance));
}

function newPest(id, pieceId, kind, position, fade, rng, pests) {
  return {
    id,
    pieceId,
    kind,
    position: { ...position },
    velocity: { x: 0, y: 0, z: 0 },
    orbitAngle: rng() * Math.PI * 2,
    orbitRadius: pests.orbitMin + rng() * (pests.orbitMax - pests.orbitMin),
    phase: rng() * Math.PI * 2,
    spread: rng() * 2 - 1,
    lift: rng() * 2 - 1,
    cooldown: 0,
    fade,
    status: 'alive',
    age: 0,
  };
}

// Where a hovering pest wants to be: on its own circle around the piece, bobbing.
export function hoverTarget(center, pest, time, pests) {
  const angle = pest.orbitAngle + time * pests.circleSpeed;
  const radius = pest.orbitRadius * pests.guardRadius;
  return {
    x: center.x + Math.cos(angle) * radius,
    y: center.y + pests.hoverHeight + Math.sin(time * pests.bobSpeed + pest.phase) * pests.bobAmplitude,
    z: center.z + Math.sin(angle) * radius,
  };
}

// Where a guarding pest wants to be: the point of the piece-to-sub segment nearest to it (no
// farther out than the leash), shifted sideways and up by its own spread so the swarm forms a
// short wall across the line instead of one clump.
export function blockTarget(center, subPosition, pest, pests) {
  const toSub = minus(subPosition, center);
  const distance = length(toSub);
  if (distance < 1e-6) return { ...center };
  const along = scale(toSub, 1 / distance);
  const reach = Math.min(Math.max(dot(minus(pest.position, center), along), 0), Math.min(distance, pests.leash));
  const flat = Math.hypot(along.x, along.z);
  const sideways = flat < 1e-6 ? { x: 1, y: 0, z: 0 } : { x: -along.z / flat, y: 0, z: along.x / flat };
  const target = add(
    add(center, scale(along, reach)),
    add(scale(sideways, pest.spread * pests.blockSpread), { x: 0, y: pest.lift * pests.blockLift, z: 0 }),
  );
  return clampToLeash(target, center, pests.leash);
}

export function createPests(pieces, pests, rng) {
  let nextId = 1;
  const swarms = pieces.map((piece) => {
    const center = { ...piece.position };
    const list = [];
    for (let i = 0; i < pests.perSwarm; i += 1) {
      const pest = newPest(nextId, piece.id, pests.kinds[i % pests.kinds.length], center, 1, rng, pests);
      nextId += 1;
      list.push({ ...pest, position: hoverTarget(center, pest, 0, pests) });
    }
    return { pieceId: piece.id, center, found: false, regrowTimer: 0, spawned: pests.perSwarm, pests: list };
  });
  return { swarms, time: 0, nextId };
}

function startScatter(pest, center, pests) {
  const away = minus(pest.position, center);
  const distance = length(away);
  const direction =
    distance < 1e-6 ? { x: Math.cos(pest.orbitAngle), y: 0, z: Math.sin(pest.orbitAngle) } : scale(away, 1 / distance);
  return { ...pest, status: 'scatter', age: 0, velocity: scale(direction, pests.scatterSpeed) };
}

function scatterStep(pest, dt, pests) {
  const age = pest.age + dt;
  if (age >= pests.scatterSec) return null;
  return {
    ...pest,
    age,
    position: add(pest.position, scale(pest.velocity, dt)),
    fade: Math.min(pest.fade, 1 - age / pests.scatterSec),
  };
}

function guardStep(pest, swarm, time, dt, steerK, { sub, alert, colliders, pests, tank, floor }) {
  const target = alert ? blockTarget(swarm.center, sub.position, pest, pests) : hoverTarget(swarm.center, pest, time, pests);
  const toTarget = minus(target, pest.position);
  const distance = length(toTarget);
  const desiredSpeed = Math.min(pests.maxSpeed, distance * pests.arrive);
  const desired = distance < 1e-6 ? { x: 0, y: 0, z: 0 } : scale(toTarget, desiredSpeed / distance);
  const velocity = add(pest.velocity, scale(minus(desired, pest.velocity), steerK));
  const moved = clampToLeash(add(pest.position, scale(velocity, dt)), swarm.center, pests.leash);
  const pushed = pushSphereOut({ ...moved, radius: pests.radius }, colliders);
  // A guard chasing its leash near a wall, the sand or the ceiling still stays inside the tank
  // (the piece placements keep this rare, but a swarm near the back wall can reach past it).
  const bounded = tank && floor ? clampToTank(pushed, tank, floor) : pushed;
  return {
    ...pest,
    position: { x: bounded.x, y: bounded.y, z: bounded.z },
    velocity,
    cooldown: Math.max(0, pest.cooldown - dt),
    fade: Math.min(1, pest.fade + dt / pests.fadeInSec),
  };
}

// The unit normal from a pest toward the sub when the pest overlaps one of the sub's spheres
// and may touch (alive, fully faded in, cooled down); otherwise null.
function touchNormal(pest, spheres, pests) {
  if (pest.fade < 1 || pest.cooldown > 0) return null;
  for (const sphere of spheres) {
    const offset = minus(sphere, pest.position);
    const distance = length(offset);
    if (distance < sphere.radius + pests.radius) {
      return distance < 1e-6 ? { x: 0, y: 1, z: 0 } : scale(offset, 1 / distance);
    }
  }
  return null;
}

export function stepPests(state, dt, { sub, foundIds, colliders, pests, collision, rng, tank, floor }) {
  const time = state.time + dt;
  const steerK = 1 - Math.exp(-pests.steer * dt);
  const spheres = sub ? subSpheres(sub, collision) : [];
  const touches = [];
  let { nextId } = state;

  const swarms = state.swarms.map((swarm) => {
    const becameFound = !swarm.found && foundIds.includes(swarm.pieceId);
    const found = swarm.found || becameFound;
    const alert = !found && sub !== null && length(minus(sub.position, swarm.center)) <= pests.alertRadius;

    const list = [];
    for (const pest of swarm.pests) {
      if (becameFound && pest.status === 'alive') {
        list.push(startScatter(pest, swarm.center, pests));
        continue;
      }
      if (pest.status === 'scatter') {
        const next = scatterStep(pest, dt, pests);
        if (next) list.push(next);
        continue;
      }
      let next = guardStep(pest, swarm, time, dt, steerK, { sub, alert, colliders, pests, tank, floor });
      const normal = touchNormal(next, spheres, pests);
      if (normal) {
        touches.push({ pestId: next.id, pieceId: swarm.pieceId, normal });
        next = { ...next, cooldown: pests.touchCooldown, velocity: scale(normal, -pests.bounceSpeed) };
      }
      list.push(next);
    }

    let { regrowTimer, spawned } = swarm;
    const alive = list.filter((pest) => pest.status === 'alive').length;
    if (found || alive >= pests.perSwarm) {
      regrowTimer = 0;
    } else {
      regrowTimer += dt;
      if (regrowTimer >= pests.regrowSec) {
        regrowTimer -= pests.regrowSec;
        const angle = rng() * Math.PI * 2;
        const radius = pests.orbitMax * pests.guardRadius;
        const edge = {
          x: swarm.center.x + Math.cos(angle) * radius,
          y: swarm.center.y + pests.hoverHeight,
          z: swarm.center.z + Math.sin(angle) * radius,
        };
        list.push(newPest(nextId, swarm.pieceId, pests.kinds[spawned % pests.kinds.length], edge, 0, rng, pests));
        nextId += 1;
        spawned += 1;
      }
    }
    return { ...swarm, found, regrowTimer, spawned, pests: list };
  });

  return { state: { swarms, time, nextId }, touches };
}

// Keep diving (Plan 4c spec 5.2): every swarm guards its piece again and regrows one pest every
// pests.regrowSec from whatever is left, the same rate the server's cap assumes. Pests still
// scattering finish their fade; ids and the time go on. Call stepPests with foundIds [] from here.
export function reviveSwarms(state) {
  return { ...state, swarms: state.swarms.map((swarm) => (swarm.found ? { ...swarm, found: false, regrowTimer: 0 } : swarm)) };
}

// A torpedo popped this pest. Unknown or already scattering ids return the same state.
export function removePest(state, pestId) {
  let removed = false;
  const swarms = state.swarms.map((swarm) => {
    const index = swarm.pests.findIndex((pest) => pest.id === pestId && pest.status === 'alive');
    if (index === -1) return swarm;
    removed = true;
    return { ...swarm, pests: swarm.pests.filter((_, i) => i !== index) };
  });
  return removed ? { ...state, swarms } : state;
}

// Pests a torpedo can target and the sub can touch.
export function livePests(state) {
  return state.swarms.flatMap((swarm) => swarm.pests.filter((pest) => pest.status === 'alive'));
}

// Everything to draw: live pests and pests still scattering.
export function visiblePests(state) {
  return state.swarms.flatMap((swarm) => swarm.pests);
}

// Pushes the sub away from the pests that touched it (the collision jolt's small bump).
export function bumpSub(sub, touches, pests) {
  if (touches.length === 0) return { sub, impact: 0 };
  const velocity = { ...sub.velocity };
  for (const touch of touches) {
    velocity.x += touch.normal.x * pests.bumpSpeed;
    velocity.y += touch.normal.y * pests.bumpSpeed;
    velocity.z += touch.normal.z * pests.bumpSpeed;
  }
  return { sub: { ...sub, velocity }, impact: pests.bumpSpeed };
}
