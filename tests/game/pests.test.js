import { describe, it, expect } from 'vitest';
import { config } from '../../shared/config.js';
import { mulberry32 } from '../../src/game/scatter.js';
import { sphereHitsCollider } from '../../src/game/collision.js';
import { floorHeight } from '../../src/game/tank.js';
import {
  createPests,
  stepPests,
  removePest,
  livePests,
  visiblePests,
  bumpSub,
  blockTarget,
  reviveSwarms,
} from '../../src/game/pests.js';

const { pests: P, collision } = config;
const PIECE = { id: 1, position: { x: 0, y: 2, z: 0 } };
const seeded = () => mulberry32(42);
const distance = (a, b) => Math.hypot(a.x - b.x, a.y - b.y, a.z - b.z);
const speed = (v) => Math.hypot(v.x, v.y, v.z);
const subAt = (x, y, z) => ({ position: { x, y, z }, velocity: { x: 0, y: 0, z: 0 }, yaw: 0 });
const options = (overrides = {}) => ({
  sub: null,
  foundIds: [],
  colliders: [],
  pests: P,
  collision,
  rng: mulberry32(7),
  ...overrides,
});

// Steps the pests for `seconds` in steps of dt; onStep sees the state after every step.
function run(state, seconds, dt, stepOptions, onStep = () => {}) {
  const touches = [];
  let current = state;
  for (let i = 0; i < Math.round(seconds / dt); i += 1) {
    const result = stepPests(current, dt, stepOptions);
    current = result.state;
    touches.push(...result.touches);
    onStep(current);
  }
  return { state: current, touches };
}

// Distance from point p to the segment from a to b.
function toSegment(p, a, b) {
  const ab = { x: b.x - a.x, y: b.y - a.y, z: b.z - a.z };
  const ap = { x: p.x - a.x, y: p.y - a.y, z: p.z - a.z };
  const lengthSq = ab.x * ab.x + ab.y * ab.y + ab.z * ab.z;
  const t = Math.min(1, Math.max(0, (ap.x * ab.x + ap.y * ab.y + ap.z * ab.z) / lengthSq));
  return distance(p, { x: a.x + ab.x * t, y: a.y + ab.y * t, z: a.z + ab.z * t });
}

// A single-piece swarm with its first pest moved to `position` (and any other fields).
function withFirstPest(fields) {
  const state = createPests([PIECE], P, seeded());
  const [first, ...rest] = state.swarms[0].pests;
  return { state: { ...state, swarms: [{ ...state.swarms[0], pests: [{ ...first, ...fields }, ...rest] }] }, first };
}

describe('createPests', () => {
  it('gives every piece a swarm of perSwarm live pests within guardRadius, in all three kinds', () => {
    const state = createPests(config.pieces, P, seeded());
    expect(state.swarms).toHaveLength(config.pieces.length);
    for (const swarm of state.swarms) {
      const piece = config.pieces.find((candidate) => candidate.id === swarm.pieceId);
      expect(swarm.pests).toHaveLength(P.perSwarm);
      for (const pest of swarm.pests) {
        expect(distance(pest.position, piece.position)).toBeLessThanOrEqual(P.guardRadius);
        expect(pest.status).toBe('alive');
        expect(pest.fade).toBe(1);
      }
      expect(new Set(swarm.pests.map((pest) => pest.kind))).toEqual(new Set(P.kinds));
    }
    const ids = livePests(state).map((pest) => pest.id);
    expect(new Set(ids).size).toBe(config.pieces.length * P.perSwarm);
  });
});

describe('stepPests', () => {
  it('hovers and circles within guardRadius while the sub is away', () => {
    const state = createPests([PIECE], P, seeded());
    const start = state.swarms[0].pests.map((pest) => ({ ...pest.position }));
    const result = run(state, 10, 1 / 30, options({ sub: subAt(0, 3, 40) }), (current) => {
      for (const pest of livePests(current)) expect(distance(pest.position, PIECE.position)).toBeLessThanOrEqual(P.guardRadius);
    });
    expect(result.touches).toHaveLength(0);
    expect(result.state.swarms[0].pests.some((pest, i) => distance(pest.position, start[i]) > 1)).toBe(true);
  });

  it('keeps hovering when the sub is just outside alertRadius', () => {
    const result = run(createPests([PIECE], P, seeded()), 5, 1 / 30, options({ sub: subAt(0, 2, P.alertRadius + 0.5) }));
    for (const pest of livePests(result.state)) expect(distance(pest.position, PIECE.position)).toBeLessThanOrEqual(P.guardRadius);
  });

  it('moves onto the line between the sub and the piece when the sub comes within alertRadius', () => {
    const sub = subAt(0, 3, 13);
    const result = run(createPests([PIECE], P, seeded()), 8, 1 / 30, options({ sub }));
    const reach = Math.hypot(P.blockSpread, P.blockLift) + 0.5;
    for (const pest of livePests(result.state)) {
      expect(toSegment(pest.position, PIECE.position, sub.position)).toBeLessThanOrEqual(reach);
    }
    expect(result.touches).toHaveLength(0);
  });

  it('never steers faster than maxSpeed and never strays past leash from its piece', () => {
    run(createPests([PIECE], P, seeded()), 8, 1 / 30, options({ sub: subAt(0, 3, 13.5) }), (current) => {
      for (const pest of livePests(current)) {
        expect(speed(pest.velocity)).toBeLessThanOrEqual(P.maxSpeed + 1e-9);
        expect(distance(pest.position, PIECE.position)).toBeLessThanOrEqual(P.leash + 1e-9);
      }
    });
  });

  it('reports a touch, bounces the pest away from the sub and starts its cooldown', () => {
    const sub = subAt(0, 3, 10);
    // The sub's nose sphere is centered at z = 10 - subSphereOffset = 8.9.
    const { state, first } = withFirstPest({ position: { x: 0, y: 3, z: 8.4 } });
    const { state: next, touches } = stepPests(state, 1 / 60, options({ sub }));
    expect(touches).toHaveLength(1);
    expect(touches[0].pestId).toBe(first.id);
    expect(touches[0].pieceId).toBe(PIECE.id);
    expect(touches[0].normal.z).toBeCloseTo(1, 1);
    expect(speed(touches[0].normal)).toBeCloseTo(1);
    const bounced = next.swarms[0].pests.find((pest) => pest.id === first.id);
    expect(bounced.velocity.z).toBeLessThan(0);
    expect(bounced.cooldown).toBe(P.touchCooldown);
  });

  it('charges each pest at most once per touchCooldown', () => {
    const sub = subAt(0, 3, 10);
    const cooling = withFirstPest({ position: { x: 0, y: 3, z: 8.4 }, cooldown: 0.5 });
    expect(stepPests(cooling.state, 1 / 60, options({ sub })).touches).toHaveLength(0);
    const ready = withFirstPest({ position: { x: 0, y: 3, z: 8.4 }, cooldown: 0.01 });
    expect(stepPests(ready.state, 1 / 60, options({ sub })).touches.map((touch) => touch.pestId)).toEqual([ready.first.id]);
  });

  it('does not let a pest touch while it is still fading in', () => {
    const { state } = withFirstPest({ position: { x: 0, y: 3, z: 8.4 }, fade: 0.5 });
    expect(stepPests(state, 1 / 60, options({ sub: subAt(0, 3, 10) })).touches).toHaveLength(0);
  });

  it('reports no touches without a sub', () => {
    const { state } = withFirstPest({ position: { x: 0, y: 3, z: 8.4 } });
    expect(stepPests(state, 1 / 60, options({ sub: null })).touches).toHaveLength(0);
  });

  it('regrows one missing pest after regrowSec at the swarm edge, fading in', () => {
    const start = createPests([PIECE], P, seeded());
    const state = removePest(start, start.swarms[0].pests[0].id);
    expect(livePests(state)).toHaveLength(P.perSwarm - 1);
    const away = options({ sub: subAt(0, 3, 40) });
    let result = run(state, P.regrowSec - 0.5, 0.5, away);
    expect(livePests(result.state)).toHaveLength(P.perSwarm - 1);
    result = run(result.state, 0.5, 0.5, away);
    const newcomer = livePests(result.state).find((pest) => pest.id >= start.nextId);
    expect(livePests(result.state)).toHaveLength(P.perSwarm);
    expect(newcomer.fade).toBe(0);
    expect(distance(newcomer.position, PIECE.position)).toBeLessThanOrEqual(P.guardRadius);
    result = run(result.state, P.fadeInSec, 0.5, away);
    expect(livePests(result.state).find((pest) => pest.id === newcomer.id).fade).toBe(1);
  });

  it('regrows only one pest per regrowSec when several are missing', () => {
    let state = createPests([PIECE], P, seeded());
    state = removePest(state, state.swarms[0].pests[0].id);
    state = removePest(state, state.swarms[0].pests[0].id);
    const away = options({ sub: subAt(0, 3, 40) });
    let result = run(state, P.regrowSec, 0.5, away);
    expect(livePests(result.state)).toHaveLength(P.perSwarm - 1);
    result = run(result.state, P.regrowSec, 0.5, away);
    expect(livePests(result.state)).toHaveLength(P.perSwarm);
  });

  it('never grows a full swarm past perSwarm', () => {
    const result = run(createPests([PIECE], P, seeded()), 60, 0.5, options({ sub: subAt(0, 3, 40) }));
    expect(livePests(result.state)).toHaveLength(P.perSwarm);
  });

  it('scatters a found piece\'s swarm, fades it out over scatterSec and never regrows it', () => {
    const found = options({ foundIds: [PIECE.id] });
    let result = run(createPests([PIECE], P, seeded()), 0.5, 0.5, found);
    expect(livePests(result.state)).toHaveLength(0);
    expect(visiblePests(result.state).every((pest) => pest.status === 'scatter')).toBe(true);
    result = run(result.state, P.scatterSec - 0.5, 0.5, found);
    expect(visiblePests(result.state).length).toBeGreaterThan(0);
    expect(Math.max(...visiblePests(result.state).map((pest) => pest.fade))).toBeLessThan(1);
    result = run(result.state, 0.5, 0.5, found);
    expect(visiblePests(result.state)).toHaveLength(0);
    result = run(result.state, P.regrowSec * 2, 0.5, found);
    expect(visiblePests(result.state)).toHaveLength(0);
  });

  it('revives a found swarm for the bonus dive: unfound again, regrowing one pest per regrowSec from nothing (Plan 4c)', () => {
    const found = options({ foundIds: [PIECE.id] });
    let result = run(createPests([PIECE], P, seeded()), P.scatterSec + 1, 0.5, found);
    expect(visiblePests(result.state)).toHaveLength(0);
    expect(result.state.swarms[0].found).toBe(true);
    const revived = reviveSwarms(result.state);
    expect(revived.swarms[0]).toMatchObject({ found: false, regrowTimer: 0, pieceId: PIECE.id });
    expect(revived.nextId).toBe(result.state.nextId);
    const bonus = options({ sub: subAt(0, 3, 40) });
    result = run(revived, P.regrowSec - 0.5, 0.5, bonus);
    expect(livePests(result.state)).toHaveLength(0);
    result = run(result.state, 0.5, 0.5, bonus);
    expect(livePests(result.state)).toHaveLength(1);
    expect(distance(livePests(result.state)[0].position, PIECE.position)).toBeLessThanOrEqual(P.guardRadius);
    result = run(result.state, P.regrowSec * (P.perSwarm - 1), 0.5, bonus);
    expect(livePests(result.state)).toHaveLength(P.perSwarm);
    result = run(result.state, P.regrowSec * 2, 0.5, bonus);
    expect(livePests(result.state)).toHaveLength(P.perSwarm);
  });

  it('lets a scattering swarm finish its fade after reviveSwarms, and leaves an unfound swarm alone', () => {
    const found = options({ foundIds: [PIECE.id] });
    const scattering = run(createPests([PIECE], P, seeded()), 0.5, 0.5, found).state;
    expect(visiblePests(scattering).every((pest) => pest.status === 'scatter')).toBe(true);
    const revived = reviveSwarms(scattering);
    const after = run(revived, P.scatterSec, 0.5, options({ sub: subAt(0, 3, 40) })).state;
    expect(visiblePests(after).filter((pest) => pest.status === 'scatter')).toHaveLength(0);
    const fresh = createPests([PIECE], P, seeded());
    expect(reviveSwarms(fresh).swarms[0]).toBe(fresh.swarms[0]);
  });

  it('keeps a pest above the sand when its piece sits close to the floor (P21)', () => {
    const { tank, floor } = config;
    const lowPiece = { id: 8, position: { x: 0, y: -3, z: 0 } };
    const result = run(createPests([lowPiece], P, seeded()), 2, 1 / 30, options({ sub: null, tank, floor }));
    for (const pest of livePests(result.state)) {
      const minY = floorHeight(pest.position.x, pest.position.z, floor) + tank.floorClearance;
      expect(pest.position.y).toBeGreaterThanOrEqual(minY - 1e-6);
    }
  });

  it('keeps a pest inside the walls when its piece sits close to one (P21)', () => {
    const { tank, floor } = config;
    const wallPiece = { id: 8, position: { x: tank.halfWidth - 1, y: 3, z: 0 } };
    const result = run(createPests([wallPiece], P, seeded()), 2, 1 / 30, options({ sub: null, tank, floor }));
    for (const pest of livePests(result.state)) {
      expect(pest.position.x).toBeLessThanOrEqual(tank.halfWidth - tank.wallMargin + 1e-6);
    }
  });

  it('keeps pests out of colliders', () => {
    const wall = { type: 'cylinder', x: 0, z: 5, radius: 1.5, yMin: -5, yMax: 20 };
    run(createPests([PIECE], P, seeded()), 8, 1 / 30, options({ sub: subAt(0, 3, 13), colliders: [wall] }), (current) => {
      for (const pest of livePests(current)) {
        expect(sphereHitsCollider({ ...pest.position, radius: P.radius - 1e-6 }, [wall])).toBe(false);
      }
    });
  });

  it('is repeatable from the same seeds', () => {
    const go = () => run(createPests(config.pieces, P, mulberry32(5)), 3, 1 / 30, options({ sub: subAt(-36, 3, -30), rng: mulberry32(9) }));
    expect(go().state).toEqual(go().state);
  });

  it('does not mutate the state it is given', () => {
    const state = createPests([PIECE], P, seeded());
    const before = structuredClone(state);
    stepPests(state, 1 / 30, options({ sub: subAt(0, 3, 10) }));
    expect(state).toEqual(before);
  });
});

describe('removePest, blockTarget and bumpSub', () => {
  it('removes one live pest by id and returns the same state for an unknown id', () => {
    const state = createPests([PIECE], P, seeded());
    const id = state.swarms[0].pests[2].id;
    const after = removePest(state, id);
    expect(livePests(after).map((pest) => pest.id)).not.toContain(id);
    expect(livePests(after)).toHaveLength(P.perSwarm - 1);
    expect(removePest(state, 9999)).toBe(state);
  });

  it('keeps a block target within leash of its piece, however far the sub is', () => {
    const [pest] = createPests([PIECE], P, seeded()).swarms[0].pests;
    const target = blockTarget(PIECE.position, { x: 0, y: 3, z: 60 }, { ...pest, position: { x: 0, y: 3, z: 30 }, spread: 1, lift: 1 }, P);
    expect(distance(target, PIECE.position)).toBeLessThanOrEqual(P.leash + 1e-9);
  });

  it('bumps the sub along each touch normal and reports the jolt', () => {
    const sub = subAt(0, 3, 10);
    const bumped = bumpSub(sub, [{ pestId: 1, pieceId: 1, normal: { x: 0, y: 0, z: 1 } }], P);
    expect(bumped.sub.velocity.z).toBeCloseTo(P.bumpSpeed);
    expect(bumped.impact).toBe(P.bumpSpeed);
    expect(sub.velocity.z).toBe(0);
  });

  it('leaves the sub alone without touches', () => {
    const sub = subAt(0, 3, 10);
    expect(bumpSub(sub, [], P)).toEqual({ sub, impact: 0 });
  });
});
