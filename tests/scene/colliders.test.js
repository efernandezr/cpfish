import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';
import * as THREE from 'three';
import { config } from '../../shared/config.js';
import { landmarkColliders } from '../../src/scene/landmarks.js';
import { createEnvironment } from '../../src/scene/environment.js';
import { subSpheres, closestPointOnCollider } from '../../src/game/collision.js';
import { ringTrails } from '../../src/game/rings.js';
import { turtlePose } from '../../src/game/turtle-path.js';

const COLLIDER_TYPES = ['cylinder', 'box', 'sphere'];

describe('landmarkColliders', () => {
  it('returns at least one collider for every zone landmark', () => {
    for (const zone of config.zones) {
      const colliders = landmarkColliders(zone.landmark);
      expect(colliders.length).toBeGreaterThan(0);
      for (const collider of colliders) expect(COLLIDER_TYPES).toContain(collider.type);
    }
  });
});

describe('createEnvironment colliders', () => {
  let warn;

  beforeEach(() => {
    // dressZone's GLB fetch fails in node (jsdom has no real network/file loader); it warns and
    // keeps the grey-box landmark, which is expected here.
    warn = vi.spyOn(console, 'warn').mockImplementation(() => {});
  });

  afterEach(() => {
    warn.mockRestore();
  });

  it('is non-empty and holds only the 3 collider types', () => {
    const { colliders } = createEnvironment(new THREE.Scene(), config);
    expect(colliders.length).toBeGreaterThan(0);
    for (const collider of colliders) expect(COLLIDER_TYPES).toContain(collider.type);
  });

  // Every piece is reachable: a sub placed at the piece position, heading -Z, must clear every
  // collider by at least config.collision.pieceClearance beyond the sub sphere's own radius, not
  // merely avoid touching it.
  for (const piece of config.pieces) {
    it(`piece ${piece.id} is reachable with pieceClearance to spare`, () => {
      const { colliders } = createEnvironment(new THREE.Scene(), config);
      const state = { position: { ...piece.position }, velocity: { x: 0, y: 0, z: 0 }, yaw: 0 };
      const spheres = subSpheres(state, config.collision);

      let worstGap = Infinity;
      let worstCollider = null;
      for (const sphere of spheres) {
        for (const collider of colliders) {
          const closest = closestPointOnCollider(sphere, collider);
          const distance = Math.hypot(sphere.x - closest.x, sphere.y - closest.y, sphere.z - closest.z);
          const gap = distance - sphere.radius;
          if (gap < worstGap) {
            worstGap = gap;
            worstCollider = collider;
          }
        }
      }

      const required = config.collision.pieceClearance;
      const message =
        `piece ${piece.id}: clearance ${worstGap.toFixed(3)} short of the required ${required} by ` +
        `${(required - worstGap).toFixed(3)}, nearest collider ${JSON.stringify(worstCollider)}`;
      expect(worstGap, message).toBeGreaterThanOrEqual(required);
    });
  }

  // Every Golden Egg is reachable the same way: a sub at the egg, heading -Z or across (+X), keeps
  // pieceClearance from every collider, so its trigger radius can be reached from open water.
  for (const egg of config.eggs) {
    for (const yaw of [0, Math.PI / 2]) {
      it(`Golden Egg ${egg.id} is reachable with pieceClearance to spare (yaw ${yaw.toFixed(2)})`, () => {
        const { colliders } = createEnvironment(new THREE.Scene(), config);
        const spheres = subSpheres({ position: { ...egg.position }, velocity: { x: 0, y: 0, z: 0 }, yaw }, config.collision);
        let worstGap = Infinity;
        for (const sphere of spheres) {
          for (const collider of colliders) {
            const closest = closestPointOnCollider(sphere, collider);
            worstGap = Math.min(worstGap, Math.hypot(sphere.x - closest.x, sphere.y - closest.y, sphere.z - closest.z) - sphere.radius);
          }
        }
        expect(worstGap, `egg ${egg.id}`).toBeGreaterThanOrEqual(config.collision.pieceClearance);
      });
    }
  }
});

// Plan 4b: every ring of the five trails sits in open water, farther than passRadius + 1 from every
// collider (rocks, landmarks, the grey barn stand-in), so passing it never needs a bump.
describe('ring trails and the colliders', () => {
  let warn;
  beforeEach(() => {
    warn = vi.spyOn(console, 'warn').mockImplementation(() => {});
  });
  afterEach(() => {
    warn.mockRestore();
  });

  it('keeps every ring passRadius + 1 clear of every collider', () => {
    const { colliders } = createEnvironment(new THREE.Scene(), config);
    const required = config.rings.passRadius + 1;
    for (const ring of ringTrails(config)) {
      let nearest = Infinity;
      let worst = null;
      for (const collider of colliders) {
        const closest = closestPointOnCollider(ring.position, collider);
        const gap = Math.hypot(ring.position.x - closest.x, ring.position.y - closest.y, ring.position.z - closest.z);
        if (gap < nearest) {
          nearest = gap;
          worst = collider;
        }
      }
      expect(nearest, `ring ${ring.id} (trail ${ring.trail}): ${nearest.toFixed(2)} from ${JSON.stringify(worst)}`).toBeGreaterThan(required);
    }
  });
});

// Plan 4b: the turtle is soft, but it never swims through a rock or a landmark: its whole loop, at
// the top and the bottom of its bob, keeps turtle.size from every collider.
describe('the turtle loop and the colliders', () => {
  let warn;
  beforeEach(() => {
    warn = vi.spyOn(console, 'warn').mockImplementation(() => {});
  });
  afterEach(() => {
    warn.mockRestore();
  });

  it('keeps turtle.size clear of every collider all the way round', () => {
    const { colliders } = createEnvironment(new THREE.Scene(), config);
    const { turtle } = config;
    let nearest = Infinity;
    let worst = null;
    for (let i = 0; i < 720; i += 1) {
      const { position } = turtlePose((i / 720) * turtle.periodSec, turtle, config.floor);
      for (const lift of [-turtle.bob, turtle.bob]) {
        const point = { x: position.x, y: position.y + lift, z: position.z };
        for (const collider of colliders) {
          const closest = closestPointOnCollider(point, collider);
          const gap = Math.hypot(point.x - closest.x, point.y - closest.y, point.z - closest.z);
          if (gap < nearest) {
            nearest = gap;
            worst = { point, collider };
          }
        }
      }
    }
    expect(nearest, `${nearest.toFixed(2)} at ${JSON.stringify(worst)}`).toBeGreaterThanOrEqual(turtle.size);
  });
});

// The thank-you board: a solid corkboard near the start, clear of the spawn, the grove and the pieces.
describe('the thank-you board collider', () => {
  let warn;
  beforeEach(() => {
    warn = vi.spyOn(console, 'warn').mockImplementation(() => {});
  });
  afterEach(() => {
    warn.mockRestore();
  });

  const boardCollider = (colliders) =>
    colliders.find((c) => c.type === 'box' && Math.hypot(c.x - config.thankBoard.position.x, c.z - config.thankBoard.position.z) < 0.5);
  const gapFrom = (collider, point) => {
    const closest = closestPointOnCollider(point, collider);
    return Math.hypot(point.x - closest.x, point.y - closest.y, point.z - closest.z);
  };

  it('is among the environment colliders', () => {
    const { colliders } = createEnvironment(new THREE.Scene(), config);
    expect(boardCollider(colliders)).toBeDefined();
  });

  it('leaves the spawn outside every collider', () => {
    const { colliders } = createEnvironment(new THREE.Scene(), config);
    const spheres = subSpheres({ position: { ...config.sub.spawn }, velocity: { x: 0, y: 0, z: 0 }, yaw: config.sub.spawnYaw }, config.collision);
    for (const sphere of spheres) for (const collider of colliders) expect(gapFrom(collider, sphere)).toBeGreaterThan(sphere.radius);
  });

  it('does not touch the Christmas grove or any piece', () => {
    const { colliders } = createEnvironment(new THREE.Scene(), config);
    const collider = boardCollider(colliders);
    const floorY = collider.yMin;
    for (const tree of config.christmas.trees) {
      const closest = closestPointOnCollider({ x: tree.at.x, y: floorY + 1, z: tree.at.z }, collider);
      expect(Math.hypot(tree.at.x - closest.x, tree.at.z - closest.z)).toBeGreaterThan(tree.baseRadius);
    }
    for (const piece of config.pieces) {
      expect(gapFrom(collider, piece.position)).toBeGreaterThan(config.collision.pieceClearance);
    }
  });

  it('keeps every rock off its footprint', () => {
    const { colliders } = createEnvironment(new THREE.Scene(), config);
    const board = boardCollider(colliders);
    for (const other of colliders) {
      if (other === board || other.type !== 'sphere') continue;
      const closest = closestPointOnCollider(other, board);
      expect(Math.hypot(other.x - closest.x, other.y - closest.y, other.z - closest.z), JSON.stringify(other)).toBeGreaterThan(other.radius);
    }
  });
});
