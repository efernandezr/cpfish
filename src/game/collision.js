import { clamp } from './tank.js';
import { forwardVector } from './sub-motion.js';

// Solid obstacles: landmarks, farm buildings, fences and large rocks. Pure
// module, no Three.js, no DOM. Colliders are plain data (world coordinates):
//   { type: 'cylinder', x, z, radius, yMin, yMax }
//   { type: 'box', x, z, halfX, halfZ, yaw, yMin, yMax }
//   { type: 'sphere', x, y, z, radius }

function closestOnCylinder(point, collider) {
  const { x, z, radius, yMin, yMax } = collider;
  const dx = point.x - x;
  const dz = point.z - z;
  const horizontalDist = Math.hypot(dx, dz);

  if (horizontalDist > radius) {
    // Outside the footprint: closest point is on the side (or its capped edge, via the y clamp).
    const scale = radius / horizontalDist;
    return { x: x + dx * scale, z: z + dz * scale, y: clamp(point.y, yMin, yMax) };
  }

  // Inside the circular footprint. Above or below the cylinder entirely: the nearest point is
  // straight up or down on the cap, directly under/over the query point.
  if (point.y > yMax) return { x: point.x, z: point.z, y: yMax };
  if (point.y < yMin) return { x: point.x, z: point.z, y: yMin };

  // The point is inside the solid cylinder: push out through whichever surface is nearest.
  const toSide = radius - horizontalDist;
  const toTop = yMax - point.y;
  const toBottom = point.y - yMin;
  const nearest = Math.min(toSide, toTop, toBottom);
  if (nearest === toSide) {
    if (horizontalDist === 0) return { x: x + radius, z, y: point.y };
    const scale = radius / horizontalDist;
    return { x: x + dx * scale, z: z + dz * scale, y: point.y };
  }
  return { x: point.x, z: point.z, y: nearest === toTop ? yMax : yMin };
}

function closestOnBox(point, collider) {
  const { x, z, halfX, halfZ, yaw, yMin, yMax } = collider;
  const dx = point.x - x;
  const dz = point.z - z;
  const cos = Math.cos(yaw);
  const sin = Math.sin(yaw);
  // World offset to the box's local frame (inverse of the yaw rotation).
  const localX = dx * cos - dz * sin;
  const localZ = dx * sin + dz * cos;

  const insideX = localX >= -halfX && localX <= halfX;
  const insideZ = localZ >= -halfZ && localZ <= halfZ;
  const insideY = point.y >= yMin && point.y <= yMax;

  let outLocalX = clamp(localX, -halfX, halfX);
  let outLocalZ = clamp(localZ, -halfZ, halfZ);
  let outY = clamp(point.y, yMin, yMax);

  if (insideX && insideZ && insideY) {
    // Fully inside the box: push out through whichever face is nearest, one axis at a time.
    const options = [
      { axis: 'x', depth: halfX - Math.abs(localX) },
      { axis: 'z', depth: halfZ - Math.abs(localZ) },
      { axis: 'y', depth: Math.min(yMax - point.y, point.y - yMin) },
    ].sort((a, b) => a.depth - b.depth);
    const nearest = options[0].axis;
    if (nearest === 'x') outLocalX = localX >= 0 ? halfX : -halfX;
    else if (nearest === 'z') outLocalZ = localZ >= 0 ? halfZ : -halfZ;
    else outY = point.y - yMin < yMax - point.y ? yMin : yMax;
  }

  // Back to world (forward yaw rotation).
  const worldDX = outLocalX * cos + outLocalZ * sin;
  const worldDZ = -outLocalX * sin + outLocalZ * cos;
  return { x: x + worldDX, z: z + worldDZ, y: outY };
}

function closestOnSphere(point, collider) {
  const { x, y, z, radius } = collider;
  const dx = point.x - x;
  const dy = point.y - y;
  const dz = point.z - z;
  const dist = Math.hypot(dx, dy, dz);
  if (dist === 0) return { x: x + radius, y, z };
  const scale = radius / dist;
  return { x: x + dx * scale, y: y + dy * scale, z: z + dz * scale };
}

export function closestPointOnCollider(point, collider) {
  if (collider.type === 'cylinder') return closestOnCylinder(point, collider);
  if (collider.type === 'box') return closestOnBox(point, collider);
  if (collider.type === 'sphere') return closestOnSphere(point, collider);
  throw new Error(`Unknown collider type: ${collider.type}`);
}

// Whether point sits inside the solid volume (not just close to its surface). Needed alongside
// closestPointOnCollider(): when a point is already inside, the vector from the point to its
// closest surface point aims back INTO the solid (it is the short way out), so the contact
// normal and the push distance both flip relative to the ordinary outside-looking-in case.
function isInsideCollider(point, collider) {
  if (collider.type === 'cylinder') {
    const horizontalDist = Math.hypot(point.x - collider.x, point.z - collider.z);
    return horizontalDist <= collider.radius && point.y >= collider.yMin && point.y <= collider.yMax;
  }
  if (collider.type === 'box') {
    const dx = point.x - collider.x;
    const dz = point.z - collider.z;
    const cos = Math.cos(collider.yaw);
    const sin = Math.sin(collider.yaw);
    const localX = dx * cos - dz * sin;
    const localZ = dx * sin + dz * cos;
    return (
      Math.abs(localX) <= collider.halfX &&
      Math.abs(localZ) <= collider.halfZ &&
      point.y >= collider.yMin &&
      point.y <= collider.yMax
    );
  }
  return Math.hypot(point.x - collider.x, point.y - collider.y, point.z - collider.z) <= collider.radius;
}

// How a sphere overlaps one collider: the unit normal pointing out of the solid and how far the
// sphere must move along it to just touch the surface, or null when they do not overlap.
function contactWith(sphere, collider) {
  const closest = closestPointOnCollider(sphere, collider);
  const dx = sphere.x - closest.x;
  const dy = sphere.y - closest.y;
  const dz = sphere.z - closest.z;
  const distance = Math.hypot(dx, dy, dz);
  if (distance === 0) return null;
  if (isInsideCollider(sphere, collider)) {
    // The closest surface point is the short way out, on the far side of the sphere center
    // from where the normal usually points, so both the normal and the push distance flip.
    return { nx: -dx / distance, ny: -dy / distance, nz: -dz / distance, overlap: distance + sphere.radius };
  }
  if (distance >= sphere.radius) return null;
  return { nx: dx / distance, ny: dy / distance, nz: dz / distance, overlap: sphere.radius - distance };
}

// Pushes a sphere out of every collider it overlaps, one after another. Pure.
export function pushSphereOut(sphere, colliders) {
  let { x, y, z } = sphere;
  let hit = false;
  for (const collider of colliders) {
    const contact = contactWith({ x, y, z, radius: sphere.radius }, collider);
    if (!contact) continue;
    hit = true;
    x += contact.nx * contact.overlap;
    y += contact.ny * contact.overlap;
    z += contact.nz * contact.overlap;
  }
  return { x, y, z, hit };
}

// Whether a sphere overlaps any collider (just touching does not count).
export function sphereHitsCollider(sphere, colliders) {
  return colliders.some((collider) => contactWith(sphere, collider) !== null);
}

// Two spheres, one ahead of the sub's center and one behind, along its heading.
export function subSpheres(state, collision) {
  const forward = forwardVector(state.yaw);
  const { subSphereOffset: offset, subSphereRadius: radius } = collision;
  return [
    { x: state.position.x + forward.x * offset, y: state.position.y, z: state.position.z + forward.z * offset, radius },
    { x: state.position.x - forward.x * offset, y: state.position.y, z: state.position.z - forward.z * offset, radius },
  ];
}

// Pushes the sub out of every collider its nose or tail sphere overlaps, and reflects the part of
// its velocity moving into each contact normal, scaled by restitution, so it slides along the
// tangential part instead of stopping dead. Pure: returns a new state, never mutates the input.
export function resolveSubCollisions(state, colliders, collision) {
  let position = { x: state.position.x, y: state.position.y, z: state.position.z };
  let velocity = { x: state.velocity.x, y: state.velocity.y, z: state.velocity.z };
  const forward = forwardVector(state.yaw);
  const offsets = [collision.subSphereOffset, -collision.subSphereOffset];

  let hit = false;
  let impact = 0;

  for (const offset of offsets) {
    for (const collider of colliders) {
      const sphere = {
        x: position.x + forward.x * offset,
        y: position.y,
        z: position.z + forward.z * offset,
        radius: collision.subSphereRadius,
      };
      const contact = contactWith(sphere, collider);
      if (!contact) continue;
      const { nx, ny, nz, overlap } = contact;

      hit = true;
      position = { x: position.x + nx * overlap, y: position.y + ny * overlap, z: position.z + nz * overlap };

      const inward = velocity.x * nx + velocity.y * ny + velocity.z * nz;
      if (inward < 0) {
        impact = Math.max(impact, -inward);
        const scale = (1 + collision.restitution) * inward;
        velocity = { x: velocity.x - scale * nx, y: velocity.y - scale * ny, z: velocity.z - scale * nz };
      }
    }
  }

  return { state: { position, velocity, yaw: state.yaw }, hit, impact };
}
