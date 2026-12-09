import { describe, it, expect } from 'vitest';
import { config } from '../../shared/config.js';
import { floorHeight } from '../../src/game/tank.js';
import { createSubState, forwardVector, stepSub } from '../../src/game/sub-motion.js';

const world = { sub: config.sub, tank: config.tank, floor: config.floor };
const STILL = { forward: 0, turn: 0, vertical: 0 };
const DT = 1 / 60;

function run(state, input, seconds) {
  let current = state;
  const steps = Math.round(seconds / DT);
  for (let i = 0; i < steps; i += 1) current = stepSub(current, input, DT, world);
  return current;
}

const horizontalSpeed = (state) => Math.hypot(state.velocity.x, state.velocity.z);

describe('forwardVector', () => {
  it('faces -Z at yaw 0 and -X at yaw PI/2', () => {
    expect(forwardVector(0).x).toBeCloseTo(0);
    expect(forwardVector(0).z).toBeCloseTo(-1);
    expect(forwardVector(Math.PI / 2).x).toBeCloseTo(-1);
    expect(forwardVector(Math.PI / 2).z).toBeCloseTo(0);
  });
});

describe('stepSub', () => {
  it('starts at the spawn point, still', () => {
    const state = createSubState(config.sub);
    expect(state.position).toEqual(config.sub.spawn);
    expect(state.velocity).toEqual({ x: 0, y: 0, z: 0 });
    expect(state.yaw).toBe(config.sub.spawnYaw);
  });

  it('moves along -Z when going forward at yaw 0', () => {
    const start = createSubState(config.sub);
    const end = run(start, { ...STILL, forward: 1 }, 1);
    expect(end.position.z).toBeLessThan(start.position.z - 3);
    expect(end.position.x).toBeCloseTo(start.position.x, 5);
  });

  it('turns left (yaw grows) when turn is +1', () => {
    const start = createSubState(config.sub);
    const end = run(start, { ...STILL, turn: 1 }, 2);
    expect(end.yaw).toBeGreaterThan(start.yaw);
  });

  it('ramps the yaw rate toward turn * turnRate instead of snapping to it', () => {
    const start = createSubState(config.sub);
    const afterOneStep = stepSub(start, { ...STILL, turn: 1 }, DT, world);
    expect(afterOneStep.yawRate).toBeGreaterThan(0);
    expect(afterOneStep.yawRate).toBeLessThan(config.sub.turnRate);

    const settled = run(start, { ...STILL, turn: 1 }, 2);
    expect(Math.abs(settled.yawRate - config.sub.turnRate) / config.sub.turnRate).toBeLessThan(0.01);
  });

  it('eases the yaw rate back toward 0 once turn input stops', () => {
    const turning = run(createSubState(config.sub), { ...STILL, turn: 1 }, 1);
    const released = run(turning, STILL, 0.5);
    expect(Math.abs(released.yawRate)).toBeLessThan(Math.abs(turning.yawRate));
  });

  it('approaches max speed without exceeding it', () => {
    const end = run(createSubState(config.sub), { ...STILL, forward: 1 }, 3);
    expect(horizontalSpeed(end)).toBeGreaterThan(config.sub.maxSpeed * 0.95);
    expect(horizontalSpeed(end)).toBeLessThanOrEqual(config.sub.maxSpeed + 1e-9);
  });

  it('reverses slower than it goes forward', () => {
    const end = run(createSubState(config.sub), { ...STILL, forward: -1 }, 3);
    const reverseMax = config.sub.maxSpeed * config.sub.reverseFactor;
    expect(end.velocity.z).toBeGreaterThan(0);
    expect(horizontalSpeed(end)).toBeGreaterThan(reverseMax * 0.95);
    expect(horizontalSpeed(end)).toBeLessThanOrEqual(reverseMax + 1e-9);
  });

  it('coasts to a stop with no input', () => {
    const moving = run(createSubState(config.sub), { ...STILL, forward: 1 }, 2);
    const stopped = run(moving, STILL, 3);
    expect(horizontalSpeed(stopped)).toBeLessThan(0.05);
  });

  it('rises with vertical +1 and dives with vertical -1', () => {
    const start = createSubState(config.sub);
    expect(run(start, { ...STILL, vertical: 1 }, 1).position.y).toBeGreaterThan(start.position.y + 2);
    expect(run(start, { ...STILL, vertical: -1 }, 1).position.y).toBeLessThan(start.position.y - 2);
  });

  it('never leaves the tank', () => {
    const { tank, floor } = config;
    let state = run(createSubState(config.sub), { forward: 1, turn: 0, vertical: 1 }, 20);
    expect(state.position.z).toBeGreaterThanOrEqual(-(tank.halfDepth - tank.wallMargin));
    expect(state.position.y).toBeLessThanOrEqual(tank.ceilingY - tank.ceilingClearance);
    state = run(state, { ...STILL, vertical: -1 }, 20);
    const sand = floorHeight(state.position.x, state.position.z, floor);
    expect(state.position.y).toBeGreaterThanOrEqual(sand + tank.floorClearance - 1e-9);
  });

  it('does not mutate the previous state', () => {
    const start = createSubState(config.sub);
    const copy = structuredClone(start);
    stepSub(start, { forward: 1, turn: 1, vertical: 1 }, DT, world);
    expect(start).toEqual(copy);
  });
});
