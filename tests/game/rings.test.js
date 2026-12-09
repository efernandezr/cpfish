import { describe, it, expect } from 'vitest';
import { config } from '../../shared/config.js';
import { floorHeight } from '../../src/game/tank.js';
import { ringTrails, checkRings, ringPass } from '../../src/game/rings.js';
import { createRunState, passRing } from '../../src/game/run-state.js';

const rings = ringTrails(config);
const wrap = (angle) => Math.atan2(Math.sin(angle), Math.cos(angle));

describe('ringTrails', () => {
  it('lays out 30 rings in 5 trails of 6, one trail per zone, ids 1 to 30 in order', () => {
    expect(rings).toHaveLength(30);
    expect(rings.map((ring) => ring.id)).toEqual(Array.from({ length: 30 }, (_, i) => i + 1));
    for (const zone of config.zones) {
      const trail = rings.filter((ring) => ring.trail === zone.id);
      expect(trail.map((ring) => ring.index)).toEqual([0, 1, 2, 3, 4, 5]);
    }
    expect(ringTrails(config)).toEqual(rings);
  });

  it('starts each trail just ahead of the spawn and ends it rings.endShort short of its zone', () => {
    const start = { x: config.sub.spawn.x, z: config.sub.spawn.z - config.rings.startAhead };
    for (const zone of config.zones) {
      const trail = rings.filter((ring) => ring.trail === zone.id);
      const last = trail[5].position;
      expect(Math.hypot(last.x - zone.x, last.z - zone.z)).toBeCloseTo(config.rings.endShort, 6);
      // Every ring of a trail is nearer its zone than the one before it.
      const toZone = trail.map((ring) => Math.hypot(ring.position.x - zone.x, ring.position.z - zone.z));
      for (let i = 1; i < toZone.length; i += 1) expect(toZone[i]).toBeLessThan(toZone[i - 1]);
      expect(Math.hypot(trail[0].position.x - start.x, trail[0].position.z - start.z)).toBeLessThan(Math.hypot(zone.x - start.x, zone.z - start.z) / 3);
    }
  });

  it('keeps every ring between heights.min and heights.max, inside the glass and above the sand', () => {
    const { tank, floor } = config;
    for (const { id, position } of rings) {
      expect(position.y, `ring ${id}`).toBeGreaterThanOrEqual(config.rings.heights.min);
      expect(position.y, `ring ${id}`).toBeLessThanOrEqual(config.rings.heights.max);
      expect(Math.abs(position.x), `ring ${id}`).toBeLessThanOrEqual(tank.halfWidth - tank.wallMargin - config.rings.model.radius);
      expect(Math.abs(position.z), `ring ${id}`).toBeLessThanOrEqual(tank.halfDepth - tank.wallMargin - config.rings.model.radius);
      expect(position.y + config.rings.model.radius, `ring ${id}`).toBeLessThanOrEqual(tank.ceilingY - tank.ceilingClearance);
      expect(position.y - config.rings.model.radius, `ring ${id}`).toBeGreaterThan(floorHeight(position.x, position.z, floor) + tank.floorClearance);
    }
  });

  it('rises and dives once along every trail', () => {
    for (const zone of config.zones) {
      const heights = rings.filter((ring) => ring.trail === zone.id).map((ring) => ring.position.y);
      expect(Math.max(...heights)).toBeGreaterThan(heights[5]);
      expect(Math.min(...heights)).toBeLessThan(heights[5]);
      expect(heights.indexOf(Math.max(...heights))).toBeLessThan(heights.indexOf(Math.min(...heights)));
    }
  });

  it('keeps any two rings far enough apart that the sub never passes two at once', () => {
    for (let a = 0; a < rings.length; a += 1) {
      for (let b = a + 1; b < rings.length; b += 1) {
        const p = rings[a].position;
        const q = rings[b].position;
        expect(Math.hypot(p.x - q.x, p.y - q.y, p.z - q.z), `rings ${rings[a].id} and ${rings[b].id}`).toBeGreaterThan(2 * config.rings.passRadius);
      }
    }
  });

  it('turns each ring to face along its trail, toward the next ring', () => {
    for (const ring of rings.filter((candidate) => candidate.index < 5)) {
      const next = rings.find((candidate) => candidate.id === ring.id + 1);
      const heading = Math.atan2(-(next.position.x - ring.position.x), -(next.position.z - ring.position.z));
      expect(Math.abs(wrap(heading - ring.yaw)), `ring ${ring.id}`).toBeLessThan(0.6);
    }
  });
});

describe('checkRings', () => {
  const ring = rings[0];
  const near = (offset) => ({ x: ring.position.x + offset, y: ring.position.y, z: ring.position.z });

  it('finds a ring within passRadius from any side, and only once', () => {
    expect(checkRings([], rings, near(config.rings.passRadius - 0.01), config.rings.passRadius)).toBe(ring);
    expect(checkRings([], rings, near(-(config.rings.passRadius - 0.01)), config.rings.passRadius)).toBe(ring);
    expect(checkRings([], rings, near(config.rings.passRadius + 0.01), config.rings.passRadius)).toBeNull();
    expect(checkRings([ring.id], rings, near(0), config.rings.passRadius)).toBeNull();
  });
});

describe('ringPass', () => {
  const run = createRunState([1], []);
  const [first, second] = rings;

  it('gives 25 for a ring and 50 for a chain ring, and null for a ring already passed', () => {
    const one = ringPass(run, first, 4, config);
    expect(one).toMatchObject({ points: 25, chain: false });
    expect(one.run.counts).toMatchObject({ rings: 1, chainRings: 0 });
    expect(ringPass(one.run, first, 5, config)).toBeNull();
    const two = ringPass(one.run, second, 6.5, config);
    expect(two).toMatchObject({ points: 50, chain: true });
    expect(two.run.counts).toMatchObject({ rings: 2, chainRings: 1 });
    expect(ringPass(one.run, second, 8, config)).toMatchObject({ points: 25, chain: false });
  });

  it('gives nothing once the run is finished (the End card stays frozen)', () => {
    const finished = { ...run, finished: true };
    expect(ringPass(finished, first, 4, config)).toBeNull();
  });
});

describe('passRing (run state)', () => {
  const start = () => createRunState([1, 2], [1]);

  it('counts a ring once, and never the first ring of a run as a chain', () => {
    let run = passRing(start(), 1, 10, config);
    expect(run.counts).toMatchObject({ rings: 1, chainRings: 0 });
    expect(run.passedRings).toEqual([1]);
    expect(passRing(run, 1, 11, config)).toBe(run);
    run = passRing(run, 2, 12, config);
    expect(run.counts).toMatchObject({ rings: 2, chainRings: 1 });
  });

  it('chains a ring passed within chainSec of the one before it: 2.9 s yes, 3.0 s yes (the boundary), 3.1 s no', () => {
    expect(config.rings.chainSec).toBe(3);
    const first = passRing(start(), 1, 20, config);
    expect(passRing(first, 2, 22.9, config).counts.chainRings).toBe(1);
    expect(passRing(first, 2, 23.0, config).counts.chainRings).toBe(1);
    expect(passRing(first, 2, 23.1, config).counts.chainRings).toBe(0);
    // The chain runs from the ring just before, so a broken chain starts again at the next one.
    const broken = passRing(first, 2, 30, config);
    expect(passRing(broken, 3, 32, config).counts).toMatchObject({ rings: 3, chainRings: 1 });
  });

  it('counts nothing once the run is finished (the End card stays frozen), in the bonus dive too (Plan 4c)', () => {
    const finished = { ...start(), finished: true };
    expect(passRing(finished, 1, 10, config)).toBe(finished);
    const bonus = { ...finished, bonus: true };
    expect(passRing(bonus, 1, 10, config)).toBe(bonus);
  });

  it('keeps chainRings at most rings - 1, and the other counts as they were', () => {
    let run = start();
    for (let id = 1; id <= 30; id += 1) run = passRing(run, id, id, config);
    expect(run.counts).toEqual({ videos: 0, pestHits: 0, pestTouches: 0, eggs: 0, rings: 30, chainRings: 29, quizCorrect: 0 });
    expect(run.finished).toBe(false);
  });

  it('does not mutate the run it is given', () => {
    const given = start();
    passRing(given, 1, 5, config);
    expect(given.passedRings).toEqual([]);
    expect(given.counts.rings).toBe(0);
    expect(given.lastRingAt).toBeNull();
  });
});
