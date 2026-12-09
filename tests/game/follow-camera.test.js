import { describe, it, expect } from 'vitest';
import { config } from '../../shared/config.js';
import { floorHeight } from '../../src/game/tank.js';
import { createSubState } from '../../src/game/sub-motion.js';
import { cameraGoal, createCameraState, stepCamera, stepOrbit } from '../../src/game/follow-camera.js';

const world = { camera: config.camera, floor: config.floor, tank: config.tank };
const { camera } = config;
const NO_ORBIT = { yaw: 0, pitch: 0 };

describe('cameraGoal', () => {
  it('sits behind and above the sub, looking ahead of it', () => {
    const sub = createSubState(config.sub);
    const goal = cameraGoal(sub, NO_ORBIT, camera);
    expect(goal.position.x).toBeCloseTo(sub.position.x);
    expect(goal.position.y).toBeCloseTo(sub.position.y + camera.height);
    expect(goal.position.z).toBeCloseTo(sub.position.z + camera.distance);
    expect(goal.target.z).toBeCloseTo(sub.position.z - camera.lookAhead);
  });

  it('swings around the sub with the orbit yaw', () => {
    const sub = createSubState(config.sub);
    const goal = cameraGoal(sub, { yaw: Math.PI / 2, pitch: 0 }, camera);
    expect(goal.position.x).toBeCloseTo(sub.position.x + camera.distance);
    expect(goal.position.z).toBeCloseTo(sub.position.z);
  });

  it('raises the camera goal above its level height when pitch is positive', () => {
    const sub = createSubState(config.sub);
    const level = cameraGoal(sub, NO_ORBIT, camera);
    const tilted = cameraGoal(sub, { yaw: 0, pitch: config.camera.pitchMax }, camera);
    expect(tilted.position.y).toBeGreaterThan(level.position.y);
  });
});

describe('stepCamera', () => {
  it('starts on the goal', () => {
    const sub = createSubState(config.sub);
    expect(createCameraState(sub, camera)).toEqual(cameraGoal(sub, NO_ORBIT, camera));
  });

  it('eases toward the goal and settles on it', () => {
    const sub = createSubState(config.sub);
    let state = { position: { x: 0, y: 20, z: 0 }, target: { x: 0, y: 0, z: 0 } };
    for (let i = 0; i < 300; i += 1) state = stepCamera(state, sub, NO_ORBIT, 1 / 60, world);
    const goal = cameraGoal(sub, NO_ORBIT, camera);
    expect(state.position.x).toBeCloseTo(goal.position.x, 2);
    expect(state.position.y).toBeCloseTo(goal.position.y, 2);
    expect(state.position.z).toBeCloseTo(goal.position.z, 2);
    expect(state.target.z).toBeCloseTo(goal.target.z, 2);
  });

  it('never dips below the sand', () => {
    const sub = { ...createSubState(config.sub), position: { x: 10, y: 1.5, z: 10 } };
    const start = { position: { x: 10, y: -30, z: 19 }, target: { x: 10, y: 0, z: 6 } };
    const state = stepCamera(start, sub, NO_ORBIT, 1 / 60, world);
    const sand = floorHeight(state.position.x, state.position.z, config.floor);
    expect(state.position.y).toBeGreaterThanOrEqual(sand + camera.floorClearance - 1e-9);
  });

  it('never rises above the ceiling limit even fully tilted up', () => {
    const highSpot = config.tank.ceilingY - config.tank.ceilingClearance - 0.1;
    const sub = { ...createSubState(config.sub), position: { x: 0, y: highSpot, z: 0 } };
    let state = { position: { x: 0, y: 5, z: 9 }, target: { x: 0, y: 0, z: 5 } };
    for (let i = 0; i < 300; i += 1) {
      state = stepCamera(state, sub, { yaw: 0, pitch: config.camera.pitchMax }, 1 / 60, world);
    }
    expect(state.position.y).toBeLessThanOrEqual(config.tank.ceilingY - config.tank.ceilingClearance + 1e-9);
  });

  it('stays inside the side walls when the sub backs up to one', () => {
    const edge = config.tank.halfWidth - config.tank.wallMargin;
    // Yaw PI / 2 faces -X, so the camera goal sits behind the sub at +X, beyond the wall.
    const sub = { ...createSubState(config.sub), position: { x: edge, y: 8, z: 0 }, yaw: Math.PI / 2 };
    let state = createCameraState(sub, camera);
    for (let i = 0; i < 300; i += 1) state = stepCamera(state, sub, NO_ORBIT, 1 / 60, world);
    expect(state.position.x).toBeLessThanOrEqual(config.tank.halfWidth - camera.wallClearance + 1e-9);
  });

  it('stays inside the back wall when the sub backs up to it', () => {
    const edge = config.tank.halfDepth - config.tank.wallMargin;
    const sub = { ...createSubState(config.sub), position: { x: 0, y: 8, z: edge }, yaw: 0 };
    let state = createCameraState(sub, camera);
    for (let i = 0; i < 300; i += 1) state = stepCamera(state, sub, NO_ORBIT, 1 / 60, world);
    expect(state.position.z).toBeLessThanOrEqual(config.tank.halfDepth - camera.wallClearance + 1e-9);
  });

  it('stays inside a corner while orbiting', () => {
    const edge = config.tank.halfWidth - config.tank.wallMargin;
    // Sub yaw -PI / 4 plus orbit yaw -PI / 2 puts the camera goal behind the sub, out past the corner.
    const sub = { ...createSubState(config.sub), position: { x: -edge, y: 8, z: -edge }, yaw: -Math.PI / 4 };
    let state = createCameraState(sub, camera);
    for (let i = 0; i < 300; i += 1) state = stepCamera(state, sub, { yaw: -Math.PI / 2, pitch: 0 }, 1 / 60, world);
    expect(Math.abs(state.position.x)).toBeLessThanOrEqual(config.tank.halfWidth - camera.wallClearance + 1e-9);
    expect(Math.abs(state.position.z)).toBeLessThanOrEqual(config.tank.halfDepth - camera.wallClearance + 1e-9);
  });

  it('never dips below the sand when tilted up with the sub near the floor', () => {
    const low = floorHeight(10, 10, config.floor) + config.tank.floorClearance;
    const sub = { ...createSubState(config.sub), position: { x: 10, y: low, z: 10 } };
    let state = createCameraState(sub, camera);
    for (let i = 0; i < 300; i += 1) {
      state = stepCamera(state, sub, { yaw: 0, pitch: config.camera.pitchMin }, 1 / 60, world);
      const sand = floorHeight(state.position.x, state.position.z, config.floor);
      expect(state.position.y).toBeGreaterThanOrEqual(sand + camera.floorClearance - 1e-9);
    }
  });
});

describe('stepOrbit', () => {
  it('turns yaw with horizontal drag and tilts pitch with vertical drag', () => {
    const orbit = stepOrbit(NO_ORBIT, { active: true, deltaX: 100, deltaY: 50 }, 1 / 60, camera);
    expect(orbit.yaw).toBeCloseTo(-100 * camera.orbitSensitivity);
    expect(orbit.pitch).toBeCloseTo(50 * camera.pitchSensitivity);
  });

  it('clamps pitch to pitchMin and pitchMax while dragging', () => {
    const up = stepOrbit(NO_ORBIT, { active: true, deltaX: 0, deltaY: -100000 }, 1 / 60, camera);
    expect(up.pitch).toBe(config.camera.pitchMin);
    const down = stepOrbit(NO_ORBIT, { active: true, deltaX: 0, deltaY: 100000 }, 1 / 60, camera);
    expect(down.pitch).toBe(config.camera.pitchMax);
  });

  it('eases yaw and pitch back to 0 after release', () => {
    let orbit = { yaw: 1, pitch: config.camera.pitchMax };
    for (let i = 0; i < 180; i += 1) orbit = stepOrbit(orbit, { active: false, deltaX: 0, deltaY: 0 }, 1 / 60, camera);
    expect(Math.abs(orbit.yaw)).toBeLessThan(0.01);
    expect(Math.abs(orbit.pitch)).toBeLessThan(0.01);
  });
});
