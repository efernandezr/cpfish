import * as THREE from 'three';
import { config } from '../../shared/config.js';
import { subSpheres, closestPointOnCollider } from '../../src/game/collision.js';

// Shared by the zone builder tests (Plan 2, Tasks 10 to 13b).

export const boxOf = (object) => new THREE.Box3().setFromObject(object, true);

// Distance from p to a solid collider given in the same frame: 0 on or inside it.
export function outside(p, c) {
  const dy = c.type === 'sphere' ? 0 : Math.max(c.yMin - p.y, p.y - c.yMax, 0);
  if (c.type === 'sphere') return Math.max(0, Math.hypot(p.x - c.x, p.y - c.y, p.z - c.z) - c.radius);
  if (c.type === 'cylinder') return Math.hypot(Math.max(Math.hypot(p.x - c.x, p.z - c.z) - c.radius, 0), dy);
  const dx = p.x - c.x;
  const dz = p.z - c.z;
  const cos = Math.cos(c.yaw);
  const sin = Math.sin(c.yaw);
  const localX = dx * cos - dz * sin;
  const localZ = dx * sin + dz * cos;
  return Math.hypot(Math.max(Math.abs(localX) - c.halfX, 0), dy, Math.max(Math.abs(localZ) - c.halfZ, 0));
}

// Every vertex of the plain meshes under `object`, in the frame of its top-most parent.
export function eachVertex(object, visit) {
  let top = object;
  while (top.parent) top = top.parent;
  top.updateMatrixWorld(true);
  const point = new THREE.Vector3();
  object.traverse((child) => {
    if (!child.isMesh || child.isInstancedMesh) return;
    const { position } = child.geometry.attributes;
    for (let i = 0; i < position.count; i += 1) visit(point.fromBufferAttribute(position, i).applyMatrix4(child.matrixWorld));
  });
}

// The largest distance from any vertex of `object` to the nearest of `colliders` (0 when every
// vertex is covered).
export function worstOutside(object, colliders) {
  let worst = 0;
  eachVertex(object, (p) => {
    worst = Math.max(worst, Math.min(...colliders.map((c) => outside(p, c))));
  });
  return worst;
}

// The smallest gap between the sub's two spheres at `position` (heading `yaw`) and any collider;
// negative when they overlap. A sphere whose center is inside a collider counts its distance to
// the nearest face as depth (closestPointOnCollider() returns that face), so a sphere deep inside a
// thick box still reads as overlapping.
export function worstGap(position, colliders, yaw = 0) {
  let worst = Infinity;
  for (const sphere of subSpheres({ position, velocity: { x: 0, y: 0, z: 0 }, yaw }, config.collision)) {
    for (const collider of colliders) {
      const closest = closestPointOnCollider(sphere, collider);
      const distance = Math.hypot(sphere.x - closest.x, sphere.y - closest.y, sphere.z - closest.z);
      const inside = outside(sphere, collider) === 0;
      worst = Math.min(worst, (inside ? -distance : distance) - sphere.radius);
    }
  }
  return worst;
}
