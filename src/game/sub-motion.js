import { clampToTank } from './tank.js';

// Sub physics. Pure: takes a state, returns a new one.
// Yaw 0 faces -Z. Positive yaw turns left (counterclockwise seen from above).

export function createSubState(subConfig) {
  return {
    position: { ...subConfig.spawn },
    velocity: { x: 0, y: 0, z: 0 },
    yaw: subConfig.spawnYaw,
    yawRate: 0,
  };
}

export function forwardVector(yaw) {
  return { x: -Math.sin(yaw), z: -Math.cos(yaw) };
}

export function stepSub(state, input, dt, { sub, tank, floor }) {
  // The turn rate eases toward its target instead of snapping to it, so a turn
  // ramps up (and back down on release) instead of feeling instant.
  const turnK = 1 - Math.exp(-sub.turnResponse * dt);
  const yawRate = state.yawRate + (input.turn * sub.turnRate - state.yawRate) * turnK;
  const yaw = state.yaw + yawRate * dt;
  const throttle = input.forward >= 0 ? input.forward : input.forward * sub.reverseFactor;
  const direction = forwardVector(yaw);
  const target = {
    x: direction.x * throttle * sub.maxSpeed,
    y: input.vertical * sub.verticalSpeed,
    z: direction.z * throttle * sub.maxSpeed,
  };

  // Frame-rate independent easing toward the target velocity.
  const k = 1 - Math.exp(-sub.response * dt);
  const velocity = {
    x: state.velocity.x + (target.x - state.velocity.x) * k,
    y: state.velocity.y + (target.y - state.velocity.y) * k,
    z: state.velocity.z + (target.z - state.velocity.z) * k,
  };

  const moved = {
    x: state.position.x + velocity.x * dt,
    y: state.position.y + velocity.y * dt,
    z: state.position.z + velocity.z * dt,
  };
  const position = clampToTank(moved, tank, floor);

  // Stop pushing into a wall, the sand or the ceiling.
  if (position.x !== moved.x) velocity.x = 0;
  if (position.y !== moved.y) velocity.y = 0;
  if (position.z !== moved.z) velocity.z = 0;

  return { position, velocity, yaw, yawRate };
}
