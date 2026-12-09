import { forwardVector } from './sub-motion.js';
import { floorHeight } from './tank.js';
import { sphereHitsCollider } from './collision.js';
import { add, sub as minus, scale, dot, length } from './math.js';

// Torpedoes (demo design section 5.2). Pure: no Three.js, no DOM; returns new objects.
// Fired from the sub's nose with a cooldown, at most torpedoes.pool in flight. On firing, a
// torpedo locks onto the nearest live pest inside a cone in front of the sub (coneHalfAngleDeg
// either side of the nose) and within range, then homes in at a limited turn rate; with no
// target, or once its target is gone, it flies straight. It hits the first pest it passes
// within hitRadius, and fizzles after maxDistance or on the sand, a wall, the surface or an
// obstacle. Long frames are split into steps of at most maxStep, so nothing is skipped.

const normalize = (v) => scale(v, 1 / length(v));

export function createTorpedoes() {
  return { list: [], cooldown: 0, nextId: 1 };
}

function launchPoint(sub, torpedoes) {
  const forward = forwardVector(sub.yaw);
  return {
    x: sub.position.x + forward.x * torpedoes.noseOffset,
    y: sub.position.y,
    z: sub.position.z + forward.z * torpedoes.noseOffset,
  };
}

// The nearest live pest inside the cone in front of the nose and within range, or null.
export function pickTarget(sub, pests, torpedoes) {
  const nose = launchPoint(sub, torpedoes);
  const forward = forwardVector(sub.yaw);
  const axis = { x: forward.x, y: 0, z: forward.z };
  const cosLimit = Math.cos((torpedoes.coneHalfAngleDeg * Math.PI) / 180);
  let best = null;
  let bestDistance = Infinity;
  for (const pest of pests) {
    const offset = minus(pest.position, nose);
    const distance = length(offset);
    if (distance < 1e-6 || distance > torpedoes.range) continue;
    if (dot(offset, axis) / distance < cosLimit) continue;
    if (distance < bestDistance) {
      best = pest;
      bestDistance = distance;
    }
  }
  return best ? best.id : null;
}

export function fireTorpedo(state, sub, pests, torpedoes) {
  if (state.cooldown > 0 || state.list.length >= torpedoes.pool) return { state, fired: false };
  const forward = forwardVector(sub.yaw);
  const torpedo = {
    id: state.nextId,
    position: launchPoint(sub, torpedoes),
    direction: { x: forward.x, y: 0, z: forward.z },
    travelled: 0,
    targetId: pickTarget(sub, pests, torpedoes),
  };
  return {
    state: { list: [...state.list, torpedo], cooldown: torpedoes.cooldown, nextId: state.nextId + 1 },
    fired: true,
  };
}

// Turns unit vector `from` toward unit vector `to` by at most maxAngle radians.
export function turnToward(from, to, maxAngle) {
  const angle = Math.acos(Math.min(1, Math.max(-1, dot(from, to))));
  if (angle <= maxAngle) return { ...to };
  const sin = Math.sin(angle);
  if (sin < 1e-6) {
    // Pointing straight away: swing around the vertical axis.
    const c = Math.cos(maxAngle);
    const s = Math.sin(maxAngle);
    return { x: from.x * c + from.z * s, y: from.y, z: -from.x * s + from.z * c };
  }
  const t = maxAngle / angle;
  return normalize(add(scale(from, Math.sin((1 - t) * angle) / sin), scale(to, Math.sin(t * angle) / sin)));
}

function nearestPest(position, pests, taken, radius) {
  let best = null;
  let bestDistance = radius;
  for (const pest of pests) {
    if (taken.has(pest.id)) continue;
    const distance = length(minus(pest.position, position));
    if (distance <= bestDistance) {
      best = pest;
      bestDistance = distance;
    }
  }
  return best;
}

function fizzleReason(position, travelled, { colliders, tank, floor, torpedoes }) {
  const r = torpedoes.radius;
  if (travelled >= torpedoes.maxDistance) return 'range';
  if (position.y - r <= floorHeight(position.x, position.z, floor)) return 'sand';
  if (Math.abs(position.x) + r >= tank.halfWidth || Math.abs(position.z) + r >= tank.halfDepth) return 'wall';
  if (position.y + r >= tank.ceilingY) return 'surface';
  if (sphereHitsCollider({ ...position, radius: r }, colliders)) return 'obstacle';
  return null;
}

export function stepTorpedoes(state, dt, world) {
  const { pests, torpedoes } = world;
  const hits = [];
  const fizzles = [];
  const taken = new Set();
  const list = [];
  for (const torpedo of state.list) {
    let { position, direction, travelled, targetId } = torpedo;
    const distance = torpedoes.speed * dt;
    const steps = Math.max(1, Math.ceil(distance / torpedoes.maxStep));
    const stepLength = distance / steps;
    const stepDt = dt / steps;
    let done = false;
    for (let i = 0; i < steps && !done; i += 1) {
      const target = targetId === null ? null : pests.find((pest) => pest.id === targetId && !taken.has(pest.id));
      if (!target) {
        targetId = null;
      } else {
        const toTarget = minus(target.position, position);
        const d = length(toTarget);
        if (d > 1e-6) direction = turnToward(direction, scale(toTarget, 1 / d), torpedoes.turnRate * stepDt);
      }
      position = add(position, scale(direction, stepLength));
      travelled += stepLength;
      const hit = nearestPest(position, pests, taken, torpedoes.hitRadius);
      if (hit) {
        taken.add(hit.id);
        hits.push({ torpedoId: torpedo.id, pestId: hit.id, position });
        done = true;
      } else {
        const reason = fizzleReason(position, travelled, world);
        if (reason) {
          fizzles.push({ torpedoId: torpedo.id, position, reason });
          done = true;
        }
      }
    }
    if (!done) list.push({ ...torpedo, position, direction, travelled, targetId });
  }
  return { state: { ...state, list, cooldown: Math.max(0, state.cooldown - dt) }, hits, fizzles };
}
