import { describe, it, expect } from 'vitest';
import { config } from '../../shared/config.js';
import { createTorpedoes, fireTorpedo, stepTorpedoes, pickTarget, turnToward } from '../../src/game/torpedoes.js';

const T = config.torpedoes;
const SUB = { position: { x: 0, y: 8, z: 0 }, velocity: { x: 0, y: 0, z: 0 }, yaw: 0 };
const deg = (d) => (d * Math.PI) / 180;
const length = (v) => Math.hypot(v.x, v.y, v.z);
const angleBetween = (a, b) =>
  Math.acos(Math.min(1, Math.max(-1, (a.x * b.x + a.y * b.y + a.z * b.z) / (length(a) * length(b)))));

// A pest `dist` units from the nose, `angleDeg` to the left of straight ahead, `dy` above it.
const pestAt = (id, angleDeg, dist, dy = 0) => ({
  id,
  position: { x: -Math.sin(deg(angleDeg)) * dist, y: 8 + dy, z: -T.noseOffset - Math.cos(deg(angleDeg)) * dist },
});
const world = (pests = [], colliders = []) => ({ pests, colliders, tank: config.tank, floor: config.floor, torpedoes: T });
const single = (position, direction) => ({
  list: [{ id: 1, position, direction, travelled: 0, targetId: null }],
  cooldown: 0,
  nextId: 2,
});

function fly(state, seconds, dt, pests = [], colliders = []) {
  const hits = [];
  const fizzles = [];
  let current = state;
  for (let i = 0; i < Math.round(seconds / dt); i += 1) {
    const result = stepTorpedoes(current, dt, world(pests, colliders));
    current = result.state;
    hits.push(...result.hits);
    fizzles.push(...result.fizzles);
  }
  return { state: current, hits, fizzles };
}

describe('fireTorpedo', () => {
  it('fires one torpedo from the nose, straight ahead, and starts the cooldown', () => {
    const { state, fired } = fireTorpedo(createTorpedoes(), SUB, [], T);
    expect(fired).toBe(true);
    expect(state.list).toHaveLength(1);
    const [torpedo] = state.list;
    expect(torpedo.position.x).toBeCloseTo(0);
    expect(torpedo.position.y).toBeCloseTo(8);
    expect(torpedo.position.z).toBeCloseTo(-T.noseOffset);
    expect(torpedo.direction.z).toBeCloseTo(-1);
    expect(torpedo.targetId).toBeNull();
    expect(state.cooldown).toBe(T.cooldown);
  });

  it('waits for the cooldown between shots', () => {
    let { state } = fireTorpedo(createTorpedoes(), SUB, [], T);
    expect(fireTorpedo(state, SUB, [], T).fired).toBe(false);
    state = stepTorpedoes(state, T.cooldown, world()).state;
    expect(fireTorpedo(state, SUB, [], T).fired).toBe(true);
  });

  it('keeps at most pool torpedoes in flight', () => {
    const rapid = { ...T, cooldown: 0 };
    let state = createTorpedoes();
    for (let i = 0; i < T.pool; i += 1) state = fireTorpedo(state, SUB, [], rapid).state;
    expect(state.list).toHaveLength(T.pool);
    expect(fireTorpedo(state, SUB, [], rapid).fired).toBe(false);
  });

  it('locks onto the target it picks', () => {
    const { state } = fireTorpedo(createTorpedoes(), SUB, [pestAt(7, 25, 12)], T);
    expect(state.list[0].targetId).toBe(7);
  });
});

describe('pickTarget', () => {
  it('picks the nearest live pest inside the cone and range', () => {
    expect(pickTarget(SUB, [pestAt(1, 10, 12), pestAt(2, -20, 8)], T)).toBe(2);
  });

  it('ignores pests outside the cone, beyond range or behind', () => {
    expect(pickTarget(SUB, [pestAt(1, T.coneHalfAngleDeg + 5, 8)], T)).toBeNull();
    expect(pickTarget(SUB, [pestAt(2, 0, T.range + 1)], T)).toBeNull();
    expect(pickTarget(SUB, [pestAt(3, 180, 5)], T)).toBeNull();
    expect(pickTarget(SUB, [], T)).toBeNull();
  });

  it('measures the cone in 3D, so a pest far above the nose is outside it', () => {
    expect(pickTarget(SUB, [pestAt(1, 0, 5, 5)], T)).toBeNull();
    expect(pickTarget(SUB, [pestAt(2, 0, 10, 2)], T)).toBe(2);
  });
});

describe('stepTorpedoes', () => {
  it('homes in on its target and hits it', () => {
    const pests = [pestAt(7, 25, 12)];
    const fired = fireTorpedo(createTorpedoes(), SUB, pests, T).state;
    const { hits, state } = fly(fired, 1, 1 / 60, pests);
    expect(hits.map((hit) => hit.pestId)).toEqual([7]);
    expect(state.list).toHaveLength(0);
  });

  it('turns no faster than turnRate', () => {
    const pests = [pestAt(7, 25, 12)];
    const fired = fireTorpedo(createTorpedoes(), SUB, pests, T).state;
    const before = fired.list[0].direction;
    const after = stepTorpedoes(fired, 1 / 60, world(pests)).state.list[0].direction;
    const turned = angleBetween(before, after);
    expect(turned).toBeGreaterThan(0);
    expect(turned).toBeLessThanOrEqual(T.turnRate / 60 + 1e-9);
  });

  it('flies straight without a target and fizzles after maxDistance', () => {
    const fired = fireTorpedo(createTorpedoes(), SUB, [], T).state;
    const early = fly(fired, 54 / 60, 1 / 60);
    expect(early.state.list).toHaveLength(1);
    expect(early.state.list[0].direction.z).toBeCloseTo(-1);
    expect(early.state.list[0].position.z).toBeCloseTo(-T.noseOffset - (T.speed * 54) / 60, 5);
    const late = fly(early.state, 1 / 60, 1 / 60);
    expect(late.fizzles.map((fizzle) => fizzle.reason)).toEqual(['range']);
    expect(late.state.list).toHaveLength(0);
  });

  it('fizzles on the sand, a wall, the surface and an obstacle', () => {
    const rock = { type: 'cylinder', x: 0, z: -6, radius: 1, yMin: 0, yMax: 20 };
    expect(fly(single({ x: 0, y: 2.5, z: 0 }, { x: 0, y: -1, z: 0 }), 0.5, 1 / 60).fizzles[0].reason).toBe('sand');
    expect(fly(single({ x: 58, y: 8, z: 0 }, { x: 1, y: 0, z: 0 }), 0.5, 1 / 60).fizzles[0].reason).toBe('wall');
    expect(fly(single({ x: 0, y: 30, z: 0 }, { x: 0, y: 1, z: 0 }), 0.5, 1 / 60).fizzles[0].reason).toBe('surface');
    expect(fly(single({ x: 0, y: 8, z: -2 }, { x: 0, y: 0, z: -1 }), 0.5, 1 / 60, [], [rock]).fizzles[0].reason).toBe(
      'obstacle',
    );
  });

  it('keeps flying straight once its target is gone', () => {
    const pests = [pestAt(7, 25, 12)];
    let { state } = fireTorpedo(createTorpedoes(), SUB, pests, T);
    state = stepTorpedoes(state, 1 / 60, world(pests)).state;
    const heading = state.list[0].direction;
    state = fly(state, 5 / 60, 1 / 60).state;
    expect(state.list[0].targetId).toBeNull();
    expect(angleBetween(heading, state.list[0].direction)).toBeLessThan(1e-6);
  });

  it('does not tunnel through a pest on a long frame', () => {
    const pests = [{ id: 3, position: { x: 0, y: 8, z: -T.noseOffset - 1.5 } }];
    const state = single({ x: 0, y: 8, z: -T.noseOffset }, { x: 0, y: 0, z: -1 });
    expect(stepTorpedoes(state, 0.1, world(pests)).hits.map((hit) => hit.pestId)).toEqual([3]);
  });

  it('lets only one torpedo claim a pest', () => {
    const pests = [pestAt(4, 0, 6)];
    const rapid = { ...T, cooldown: 0 };
    let state = fireTorpedo(createTorpedoes(), SUB, pests, rapid).state;
    state = fireTorpedo(state, SUB, pests, rapid).state;
    const result = stepTorpedoes(state, 0.5, { ...world(pests), torpedoes: rapid });
    expect(result.hits).toHaveLength(1);
    expect(result.state.list).toHaveLength(1);
  });

  it('does not mutate the state it is given', () => {
    const pests = [pestAt(7, 25, 12)];
    const state = fireTorpedo(createTorpedoes(), SUB, pests, T).state;
    const before = structuredClone(state);
    stepTorpedoes(state, 1 / 60, world(pests));
    expect(state).toEqual(before);
  });
});

describe('turnToward', () => {
  it('turns by at most maxAngle and lands on the target direction when it is close enough', () => {
    const from = { x: 0, y: 0, z: -1 };
    const to = { x: -1, y: 0, z: 0 };
    const turned = turnToward(from, to, 0.1);
    expect(angleBetween(from, turned)).toBeCloseTo(0.1);
    expect(length(turned)).toBeCloseTo(1);
    expect(turnToward(from, to, Math.PI)).toEqual(to);
  });

  it('swings around the vertical axis when the target is straight behind', () => {
    const from = { x: 0, y: 0, z: -1 };
    expect(angleBetween(from, turnToward(from, { x: 0, y: 0, z: 1 }, 0.1))).toBeCloseTo(0.1);
  });
});
