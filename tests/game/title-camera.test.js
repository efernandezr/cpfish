import { describe, it, expect } from 'vitest';
import { config } from '../../shared/config.js';
import { floorHeight } from '../../src/game/tank.js';
import { titleCameraPose } from '../../src/game/title-camera.js';

const { titleCamera, tank, camera, floor } = config;
const center = config.sub.spawn;
const angleOf = (position) => Math.atan2(position.z - center.z, position.x - center.x);

describe('titleCameraPose', () => {
  it('circles the spawn at the configured radius and height, looking at the sub', () => {
    for (const time of [0, 3, 10, 47.5]) {
      const pose = titleCameraPose(time, center, titleCamera);
      expect(Math.hypot(pose.position.x - center.x, pose.position.z - center.z)).toBeCloseTo(titleCamera.radius);
      expect(pose.position.y).toBeCloseTo(center.y + titleCamera.height);
      expect(pose.target).toEqual({ x: center.x, y: center.y + titleCamera.targetLift, z: center.z });
    }
  });

  it('starts at startAngle and glides at angularSpeed radians per second', () => {
    const first = titleCameraPose(0, center, titleCamera).position;
    const second = titleCameraPose(1, center, titleCamera).position;
    expect(angleOf(first)).toBeCloseTo(titleCamera.startAngle);
    expect(angleOf(second) - angleOf(first)).toBeCloseTo(titleCamera.angularSpeed);
  });

  it('moves on between a quarter period apart, and returns to its start after one full period', () => {
    const period = (Math.PI * 2) / titleCamera.angularSpeed;
    const start = titleCameraPose(0, center, titleCamera);
    const quarter = titleCameraPose(period / 4, center, titleCamera);
    expect(Math.hypot(quarter.position.x - start.position.x, quarter.position.z - start.position.z)).toBeGreaterThan(1);

    const afterOneLap = titleCameraPose(period, center, titleCamera);
    expect(afterOneLap.position.x).toBeCloseTo(start.position.x, 5);
    expect(afterOneLap.position.y).toBeCloseTo(start.position.y, 5);
    expect(afterOneLap.position.z).toBeCloseTo(start.position.z, 5);
  });

  it('stays inside the glass, above the sand and below the surface for a whole lap', () => {
    const lap = (Math.PI * 2) / titleCamera.angularSpeed;
    for (let time = 0; time <= lap; time += lap / 72) {
      const { position } = titleCameraPose(time, center, titleCamera);
      expect(Math.abs(position.x)).toBeLessThanOrEqual(tank.halfWidth - camera.wallClearance);
      expect(Math.abs(position.z)).toBeLessThanOrEqual(tank.halfDepth - camera.wallClearance);
      expect(position.y).toBeLessThanOrEqual(tank.ceilingY - tank.ceilingClearance);
      expect(position.y).toBeGreaterThanOrEqual(floorHeight(position.x, position.z, floor) + camera.floorClearance);
    }
  });
});
