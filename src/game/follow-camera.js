import { clamp, floorHeight } from './tank.js';
import { forwardVector } from './sub-motion.js';

// Third-person camera. Pure: the game copies the result onto the Three.js camera.
// orbit.yaw is the extra swing from a horizontal mouse drag; orbit.pitch is the
// extra tilt from a vertical one. Both ease back to 0 on release. stepCamera also
// keeps the camera inside the aquarium's glass walls, above the sand and below
// the water surface.

export function cameraGoal(sub, orbit, camera) {
  const behind = forwardVector(sub.yaw + orbit.yaw);
  const ahead = forwardVector(sub.yaw);
  // Rotate the camera's (distance, height) offset by pitch around the sub's
  // horizontal axis: positive pitch raises the camera to look down at the sub,
  // negative pitch lowers it to look up toward the surface.
  const cos = Math.cos(orbit.pitch);
  const sin = Math.sin(orbit.pitch);
  const horizontal = camera.distance * cos - camera.height * sin;
  const vertical = camera.distance * sin + camera.height * cos;
  return {
    position: {
      x: sub.position.x - behind.x * horizontal,
      y: sub.position.y + vertical,
      z: sub.position.z - behind.z * horizontal,
    },
    target: {
      x: sub.position.x + ahead.x * camera.lookAhead,
      y: sub.position.y,
      z: sub.position.z + ahead.z * camera.lookAhead,
    },
  };
}

export function createCameraState(sub, camera) {
  return cameraGoal(sub, { yaw: 0, pitch: 0 }, camera);
}

export function stepCamera(state, sub, orbit, dt, { camera, floor, tank }) {
  const goal = cameraGoal(sub, orbit, camera);
  const k = 1 - Math.exp(-camera.response * dt);
  const ease = (from, to) => ({
    x: from.x + (to.x - from.x) * k,
    y: from.y + (to.y - from.y) * k,
    z: from.z + (to.z - from.z) * k,
  });
  const position = ease(state.position, goal.position);
  // Keep the camera inside the glass: camera.wallClearance off every wall, above the sand,
  // below the water surface.
  const maxX = tank.halfWidth - camera.wallClearance;
  const maxZ = tank.halfDepth - camera.wallClearance;
  position.x = clamp(position.x, -maxX, maxX);
  position.z = clamp(position.z, -maxZ, maxZ);
  const minY = floorHeight(position.x, position.z, floor) + camera.floorClearance;
  const maxY = tank.ceilingY - tank.ceilingClearance;
  position.y = clamp(position.y, minY, maxY);
  return { position, target: ease(state.target, goal.target) };
}

export function stepOrbit(orbit, drag, dt, camera) {
  if (drag.active) {
    return {
      yaw: orbit.yaw - drag.deltaX * camera.orbitSensitivity,
      pitch: clamp(orbit.pitch + drag.deltaY * camera.pitchSensitivity, camera.pitchMin, camera.pitchMax),
    };
  }
  const k = Math.exp(-camera.orbitReturn * dt);
  return { yaw: orbit.yaw * k, pitch: orbit.pitch * k };
}
