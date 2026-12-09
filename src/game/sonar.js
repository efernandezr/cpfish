// Where the sonar's blips go (Plan 4f spec 4.4). Pure: no DOM.
// sub: { position: { x, z }, yaw } as sub-motion.js keeps it (yaw 0 faces -Z, positive turns
// left); pieces: [{ id, position }]; foundIds: the pieces found; rangeUnits: the distance that
// reaches the dial's edge (config.hud.sonar.rangeUnits, the tank's half width).
// Returns one blip per piece: { id, found, angle, radius, distance }. angle: the bearing from the
// sub's heading in radians, 0 straight ahead, positive to the right (clockwise on the dial);
// radius: the horizontal distance over rangeUnits, clamped to 1, so a piece at the far wall sits on
// the edge. Height is ignored: the dial is a map seen from above.
import { forwardVector } from './sub-motion.js';

export function sonarBlips(sub, pieces, foundIds, { rangeUnits }) {
  const forward = forwardVector(sub.yaw);
  // The sub's right-hand side, seen from above (for yaw 0, facing -Z, that is +X).
  const right = { x: -forward.z, z: forward.x };
  return pieces.map((piece) => {
    const dx = piece.position.x - sub.position.x;
    const dz = piece.position.z - sub.position.z;
    const ahead = dx * forward.x + dz * forward.z;
    const side = dx * right.x + dz * right.z;
    const distance = Math.hypot(dx, dz);
    return { id: piece.id, found: foundIds.includes(piece.id), angle: Math.atan2(side, ahead), radius: Math.min(1, distance / rangeUnits), distance };
  });
}

// The missing piece nearest the sub carries the ping; null once every piece is found.
export function nearestMissing(blips) {
  let nearest = null;
  for (const blip of blips) if (!blip.found && (nearest === null || blip.distance < nearest.distance)) nearest = blip;
  return nearest === null ? null : nearest.id;
}

// A blip's place on the dial as percentages of its size: 50/50 the center, the edge at 46 from it
// (a drawing ratio, so a dot on the edge stays whole inside the circle).
const EDGE = 46;
export function blipPlace(blip) {
  return { left: 50 + EDGE * blip.radius * Math.sin(blip.angle), top: 50 - EDGE * blip.radius * Math.cos(blip.angle) };
}
