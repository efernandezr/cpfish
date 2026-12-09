import { describe, it, expect } from 'vitest';
import { config } from '../../shared/config.js';
import {
  closestPointOnCollider,
  subSpheres,
  resolveSubCollisions,
  pushSphereOut,
  sphereHitsCollider,
} from '../../src/game/collision.js';

const { collision } = config;

describe('closestPointOnCollider', () => {
  it('pushes a point outside a cylinder to the nearest side point', () => {
    const cylinder = { type: 'cylinder', x: 0, z: 0, radius: 2, yMin: 0, yMax: 5 };
    const point = closestPointOnCollider({ x: 5, y: 2, z: 0 }, cylinder);
    expect(point.x).toBeCloseTo(2);
    expect(point.z).toBeCloseTo(0);
    expect(point.y).toBeCloseTo(2);
  });

  it('clamps to the cap when a point sits above a cylinder within its radius', () => {
    const cylinder = { type: 'cylinder', x: 0, z: 0, radius: 2, yMin: 0, yMax: 5 };
    const point = closestPointOnCollider({ x: 0, y: 20, z: 0 }, cylinder);
    expect(point.y).toBeCloseTo(5);
  });

  it('pushes a point inside a cylinder out to the nearest surface', () => {
    const cylinder = { type: 'cylinder', x: 0, z: 0, radius: 2, yMin: 0, yMax: 5 };
    const point = closestPointOnCollider({ x: 0.1, y: 2.5, z: 0 }, cylinder);
    const distanceFromAxis = Math.hypot(point.x, point.z);
    expect(distanceFromAxis).toBeCloseTo(2);
  });

  it('pushes a point against a rotated box along its face normal', () => {
    const box = { type: 'box', x: 0, z: 0, halfX: 2, halfZ: 1, yaw: Math.PI / 4, yMin: 0, yMax: 3 };
    // A point sitting along the box's local +Z face direction, in world space.
    const cos = Math.cos(box.yaw);
    const sin = Math.sin(box.yaw);
    const localZ = 3;
    const worldPoint = { x: 0 * cos + localZ * sin, z: -0 * sin + localZ * cos, y: 1 };
    const point = closestPointOnCollider(worldPoint, box);
    // The closest point stays on the local +Z face (local z = halfZ), transformed to world.
    const expectedX = 0 * cos + box.halfZ * sin;
    const expectedZ = -0 * sin + box.halfZ * cos;
    expect(point.x).toBeCloseTo(expectedX);
    expect(point.z).toBeCloseTo(expectedZ);
  });

  it('closest point on a sphere sits on its surface toward the query point', () => {
    const sphere = { type: 'sphere', x: 0, y: 0, z: 0, radius: 3 };
    const point = closestPointOnCollider({ x: 10, y: 0, z: 0 }, sphere);
    expect(point.x).toBeCloseTo(3);
    expect(point.y).toBeCloseTo(0);
    expect(point.z).toBeCloseTo(0);
  });
});

describe('subSpheres', () => {
  it('places two spheres offset along the heading, at the sub radius', () => {
    const state = { position: { x: 0, y: 2, z: 0 }, velocity: { x: 0, y: 0, z: 0 }, yaw: 0 };
    const spheres = subSpheres(state, collision);
    expect(spheres).toHaveLength(2);
    for (const sphere of spheres) expect(sphere.radius).toBe(collision.subSphereRadius);
    const zs = spheres.map((sphere) => sphere.z).sort((a, b) => a - b);
    expect(zs[0]).toBeCloseTo(-collision.subSphereOffset);
    expect(zs[1]).toBeCloseTo(collision.subSphereOffset);
  });
});

describe('resolveSubCollisions', () => {
  it('a sphere touching a cylinder is pushed out to exactly radius + sphere radius from the axis', () => {
    const radius = 2;
    const colliders = [{ type: 'cylinder', x: 0, z: 0, radius, yMin: 0, yMax: 5 }];
    // Sub centered so its nose sphere overlaps the cylinder's side.
    const overlapBy = 0.4;
    const noseDistance = radius + collision.subSphereRadius - overlapBy;
    const state = {
      position: { x: noseDistance + collision.subSphereOffset, y: 2, z: 0 },
      velocity: { x: -1, y: 0, z: 0 },
      yaw: Math.PI / 2, // forward faces -X
    };
    const result = resolveSubCollisions(state, colliders, collision);
    expect(result.hit).toBe(true);
    const nose = subSpheres(result.state, collision).reduce((closest, s) =>
      Math.hypot(s.x, s.z) < Math.hypot(closest.x, closest.z) ? s : closest,
    );
    expect(Math.hypot(nose.x, nose.z)).toBeCloseTo(radius + collision.subSphereRadius, 5);
  });

  it('does not hit a cylinder when the sphere sits above yMax + radius', () => {
    const colliders = [{ type: 'cylinder', x: 0, z: 0, radius: 2, yMin: 0, yMax: 5 }];
    const state = {
      position: { x: 0, y: 5 + collision.subSphereRadius + 0.5, z: 0 },
      velocity: { x: 0, y: 0, z: 0 },
      yaw: 0,
    };
    const result = resolveSubCollisions(state, colliders, collision);
    expect(result.hit).toBe(false);
    expect(result.state.position).toEqual(state.position);
  });

  it('pushes a sphere out along a rotated box face normal', () => {
    const box = { type: 'box', x: 0, z: 0, halfX: 2, halfZ: 1, yaw: Math.PI / 4, yMin: 0, yMax: 3 };
    const cos = Math.cos(box.yaw);
    const sin = Math.sin(box.yaw);
    // A sub with yaw equal to the box's yaw faces the box's local -Z, straight at this face, so
    // its nose sphere sits at (sub center's local Z) - subSphereOffset. Place the center so the
    // nose overlaps the face by 0.3.
    const overlapBy = 0.3;
    const centerLocalZ = box.halfZ + collision.subSphereRadius - overlapBy + collision.subSphereOffset;
    const worldX = centerLocalZ * sin;
    const worldZ = centerLocalZ * cos;
    const state = {
      position: { x: worldX, y: 1, z: worldZ },
      velocity: { x: -sin, y: 0, z: -cos },
      yaw: box.yaw,
    };
    const result = resolveSubCollisions(state, [box], collision);
    expect(result.hit).toBe(true);
    // The resolved nose sphere should sit exactly halfZ away from the face along the box's local +Z normal.
    const spheres = subSpheres(result.state, collision);
    const closestToBox = spheres.reduce((closest, s) => {
      const localZ = s.x * sin + s.z * cos;
      const closestLocalZ = closest.x * sin + closest.z * cos;
      return Math.abs(localZ - box.halfZ) < Math.abs(closestLocalZ - box.halfZ) ? s : closest;
    });
    const localZ = closestToBox.x * sin + closestToBox.z * cos;
    const localX = closestToBox.x * cos - closestToBox.z * sin;
    expect(localZ).toBeCloseTo(box.halfZ + collision.subSphereRadius, 4);
    expect(Math.abs(localX)).toBeLessThan(0.05);
  });

  it('pushes a sphere whose center is inside a cylinder back out', () => {
    // A small cylinder so only the nose sphere's center falls inside it; the tail sphere, 2 x
    // subSphereOffset further along +Z, stays well clear.
    const colliders = [{ type: 'cylinder', x: 0, z: 0, radius: 1, yMin: 0, yMax: 5 }];
    const state = {
      position: { x: 0.3, y: 2, z: collision.subSphereOffset },
      velocity: { x: 0, y: 0, z: 0 },
      yaw: 0, // forward is -Z, so the nose sphere sits at z = 0 (inside the cylinder)
    };
    const result = resolveSubCollisions(state, colliders, collision);
    expect(result.hit).toBe(true);
    const [nose] = subSpheres(result.state, collision);
    expect(Math.hypot(nose.x, nose.z)).toBeCloseTo(1 + collision.subSphereRadius, 4);
  });

  it('reverses inward velocity scaled by restitution and keeps sideways velocity when driving into a wall', () => {
    // A wide, flat box acting as a wall facing -Z (yaw 0), close enough that the nose sphere
    // (subSphereOffset ahead, at z = -1.1) overlaps its near face (at z = -1.5).
    const wall = { type: 'box', x: 0, z: -2, halfX: 20, halfZ: 0.5, yaw: 0, yMin: 0, yMax: 5 };
    const state = {
      position: { x: 0, y: 2, z: 0 },
      velocity: { x: 2, y: 0, z: -5 },
      yaw: 0,
    };
    const result = resolveSubCollisions(state, [wall], collision);
    expect(result.hit).toBe(true);
    expect(result.state.velocity.z).toBeCloseTo(-collision.restitution * state.velocity.z, 5);
    expect(result.state.velocity.x).toBeCloseTo(state.velocity.x, 5);
  });

  it('the nose sphere hits when only the nose touches an obstacle ahead', () => {
    const colliders = [{ type: 'sphere', x: 0, y: 2, z: -3, radius: 1 }];
    const state = {
      position: { x: 0, y: 2, z: 0 },
      velocity: { x: 0, y: 0, z: -1 },
      yaw: 0,
    };
    const result = resolveSubCollisions(state, colliders, collision);
    expect(result.hit).toBe(true);
    // Only the nose sphere (heading -Z, ahead) should have moved toward the sphere; the sub as a
    // whole is pushed back along +Z.
    expect(result.state.position.z).toBeGreaterThan(state.position.z);
  });

  it('gives an unchanged state and hit false with no colliders', () => {
    const state = { position: { x: 1, y: 2, z: 3 }, velocity: { x: 1, y: 0, z: -1 }, yaw: 0.3 };
    const result = resolveSubCollisions(state, [], collision);
    expect(result.hit).toBe(false);
    expect(result.impact).toBe(0);
    expect(result.state).toEqual(state);
  });

  it('does not mutate the input state', () => {
    const colliders = [{ type: 'sphere', x: 0, y: 2, z: -1, radius: 2 }];
    const state = { position: { x: 0, y: 2, z: 0 }, velocity: { x: 0, y: 0, z: -1 }, yaw: 0 };
    const copy = structuredClone(state);
    resolveSubCollisions(state, colliders, collision);
    expect(state).toEqual(copy);
  });
});

describe('pushSphereOut and sphereHitsCollider', () => {
  const cylinder = { type: 'cylinder', x: 0, z: 0, radius: 2, yMin: 0, yMax: 5 };

  it('pushes an overlapping sphere out of a cylinder until it just touches', () => {
    const pushed = pushSphereOut({ x: 2.3, y: 2, z: 0, radius: 0.5 }, [cylinder]);
    expect(pushed.hit).toBe(true);
    expect(Math.hypot(pushed.x, pushed.z)).toBeCloseTo(2.5);
    expect(pushed.y).toBeCloseTo(2);
  });

  it('pushes a sphere whose center is inside a box out through the nearest face', () => {
    const box = { type: 'box', x: 0, z: 0, halfX: 2, halfZ: 1, yaw: 0, yMin: 0, yMax: 3 };
    const pushed = pushSphereOut({ x: 0, y: 1.5, z: 0.8, radius: 0.5 }, [box]);
    expect(pushed.hit).toBe(true);
    expect(pushed.z).toBeCloseTo(1.5);
  });

  it('leaves a clear sphere where it is', () => {
    expect(pushSphereOut({ x: 5, y: 2, z: 0, radius: 0.5 }, [cylinder])).toEqual({ x: 5, y: 2, z: 0, hit: false });
  });

  it('tells whether a sphere overlaps any collider', () => {
    expect(sphereHitsCollider({ x: 2.3, y: 2, z: 0, radius: 0.5 }, [cylinder])).toBe(true);
    expect(sphereHitsCollider({ x: 3, y: 2, z: 0, radius: 0.5 }, [cylinder])).toBe(false);
    expect(sphereHitsCollider({ x: 2.3, y: 2, z: 0, radius: 0.5 }, [])).toBe(false);
  });
});
