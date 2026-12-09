// Pure layout math for a dressed zone: fence posts along a line, crop rows in
// a grid. No THREE, no DOM. zone-dressing.js turns these points into placed
// objects.

// Evenly spaced points from `from` to `to`, `spacing` apart, sharing one yaw
// along the line. Yaw follows the same convention as forwardVector() in
// sub-motion.js: 0 faces -Z, positive yaw turns left (counterclockwise from
// above).
export function fencePosts(from, to, spacing) {
  const dx = to.x - from.x;
  const dz = to.z - from.z;
  const distance = Math.hypot(dx, dz);
  const count = Math.floor(distance / spacing) + 1;
  const yaw = distance === 0 ? 0 : Math.atan2(-dx, -dz);

  const points = [];
  for (let i = 0; i < count; i += 1) {
    const t = distance === 0 ? 0 : (i * spacing) / distance;
    points.push({ x: from.x + dx * t, z: from.z + dz * t, yaw });
  }
  return points;
}

// A rows x perRow grid of crop positions, anchored at zone center plus
// crops.origin, with points inside any avoid circle removed.
export function cropPositions(crops, zone, avoid = []) {
  const originX = zone.x + crops.origin.x;
  const originZ = zone.z + crops.origin.z;

  const points = [];
  for (let row = 0; row < crops.rows; row += 1) {
    for (let col = 0; col < crops.perRow; col += 1) {
      const x = originX - col * crops.spacing;
      const z = originZ + row * crops.rowGap;
      if (avoid.some((circle) => Math.hypot(x - circle.x, z - circle.z) < circle.radius)) continue;
      points.push({ x, z });
    }
  }
  return points;
}
