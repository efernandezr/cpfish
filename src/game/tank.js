// Tank geometry shared by motion, camera and scene code. Pure functions only.

export function clamp(value, min, max) {
  return Math.min(max, Math.max(min, value));
}

// Height of the sand at (x, z). The floor mesh and every clamp use this one function.
export function floorHeight(x, z, floor) {
  const f = floor.frequency;
  return floor.amplitude * (Math.sin(x * f) * Math.cos(z * f * 0.8) + 0.5 * Math.sin((x + z) * f * 1.7));
}

export function clampToTank(position, tank, floor) {
  const maxX = tank.halfWidth - tank.wallMargin;
  const maxZ = tank.halfDepth - tank.wallMargin;
  const x = clamp(position.x, -maxX, maxX);
  const z = clamp(position.z, -maxZ, maxZ);
  const minY = floorHeight(x, z, floor) + tank.floorClearance;
  const maxY = tank.ceilingY - tank.ceilingClearance;
  return { x, y: clamp(position.y, minY, maxY), z };
}
