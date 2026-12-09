// The sea turtle's path (Plan 4b spec 5): a slow loop around the tank's middle, a rectangle of
// turtle.halfWidth by turtle.halfDepth with corners rounded to turtle.cornerRadius, swum at an even
// speed, one lap every turtle.periodSec, turtle.height above the sand and bobbing turtle.bob every
// turtle.bobSec. Pure: no Three.js, no DOM. The heading follows the direction of travel, in the
// models' convention: yaw 0 faces -Z, and forward is (-sin yaw, -cos yaw), as for the sub.
import { floorHeight } from './tank.js';

// The four sides in the order the turtle swims them, from the south side heading +X: the
// direction of travel and the side's outward normal.
const SIDES = [
  { heading: { x: 1, z: 0 }, out: { x: 0, z: 1 } },
  { heading: { x: 0, z: -1 }, out: { x: 1, z: 0 } },
  { heading: { x: -1, z: 0 }, out: { x: 0, z: -1 } },
  { heading: { x: 0, z: 1 }, out: { x: -1, z: 0 } },
];

// One lap: four straights between the corner circles, and four quarter circles.
export function turtleLoopLength(turtle) {
  const r = turtle.cornerRadius;
  return 4 * (turtle.halfWidth - r) + 4 * (turtle.halfDepth - r) + 2 * Math.PI * r;
}

// Where the turtle is on the sand's map at `distance` along the lap, and its direction of travel.
function loopPoint(distance, turtle) {
  const r = turtle.cornerRadius;
  // The inner rectangle the corner circles sit on: half its width, half its depth.
  const halves = [turtle.halfWidth - r, turtle.halfDepth - r];
  let left = distance;
  for (let i = 0; i < SIDES.length; i += 1) {
    const { heading, out } = SIDES[i];
    // Along this side the inner rectangle runs half its length either way; it stands `across` out.
    const half = halves[i % 2];
    const across = halves[(i + 1) % 2];
    if (left < 2 * half) {
      const along = left - half;
      return {
        x: heading.x * along + out.x * (across + r),
        z: heading.z * along + out.z * (across + r),
        dx: heading.x,
        dz: heading.z,
      };
    }
    left -= 2 * half;
    const quarter = (Math.PI * r) / 2;
    if (left < quarter || i === SIDES.length - 1) {
      // The corner circle's center, and the radius turning from `out` to `heading`.
      const angle = Math.min(left, quarter) / r;
      const cos = Math.cos(angle);
      const sin = Math.sin(angle);
      return {
        x: heading.x * half + out.x * across + r * (out.x * cos + heading.x * sin),
        z: heading.z * half + out.z * across + r * (out.z * cos + heading.z * sin),
        dx: heading.x * cos - out.x * sin,
        dz: heading.z * cos - out.z * sin,
      };
    }
    left -= quarter;
  }
  throw new Error('turtlePose: past the end of the lap');
}

// { position: { x, y, z }, yaw } at the tank's `time`.
export function turtlePose(time, turtle, floor) {
  const lap = (((time / turtle.periodSec) % 1) + 1) % 1;
  const point = loopPoint(lap * turtleLoopLength(turtle), turtle);
  const bob = turtle.bob * Math.sin((2 * Math.PI * time) / turtle.bobSec);
  return {
    position: { x: point.x, y: floorHeight(point.x, point.z, floor) + turtle.height + bob, z: point.z },
    yaw: Math.atan2(-point.dx, -point.dz),
  };
}
