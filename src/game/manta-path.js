// The manta ray's path (Plan 2b): a slow figure eight high over the middle of the tank. Pure: no
// Three.js, no DOM. With t = 2 PI time / periodSec:
//   x = a sin(t), z = b sin(2t) / 2, y = height + bob sin(bobCycles t)
// so one lap takes periodSec, the eight spans 2a by b, and the ray rises and dips bobCycles times
// a lap. The heading follows the direction of travel (the derivative), in the models' convention:
// yaw 0 faces -Z, and forward is (-sin yaw, -cos yaw), as for the sub.
export function mantaPose(time, manta) {
  const t = (2 * Math.PI * time) / manta.periodSec;
  const position = {
    x: manta.a * Math.sin(t),
    y: manta.height + manta.bob * Math.sin(manta.bobCycles * t),
    z: (manta.b * Math.sin(2 * t)) / 2,
  };
  // dx/dt and dz/dt never vanish together (cos t = 0 makes cos 2t = -1).
  const dx = manta.a * Math.cos(t);
  const dz = manta.b * Math.cos(2 * t);
  return { position, yaw: Math.atan2(-dx, -dz) };
}
