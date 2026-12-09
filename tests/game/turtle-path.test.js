import { describe, it, expect } from 'vitest';
import { config } from '../../shared/config.js';
import { floorHeight } from '../../src/game/tank.js';
import { turtlePose, turtleLoopLength } from '../../src/game/turtle-path.js';

const turtle = config.turtle;
const wrap = (angle) => Math.atan2(Math.sin(angle), Math.cos(angle));
const lap = Array.from({ length: 1801 }, (_, i) => (i / 1800) * turtle.periodSec);

describe('turtlePose', () => {
  it('comes back to the same place and heading after periodSec', () => {
    for (const time of [0, 13.7, 61]) {
      const now = turtlePose(time, turtle, config.floor);
      const later = turtlePose(time + turtle.periodSec, turtle, config.floor);
      expect(later.position.x).toBeCloseTo(now.position.x, 6);
      expect(later.position.z).toBeCloseTo(now.position.z, 6);
      expect(wrap(later.yaw - now.yaw)).toBeCloseTo(0, 6);
    }
  });

  it('swims the rounded rectangle at an even speed', () => {
    expect(turtleLoopLength(turtle)).toBeCloseTo(4 * (18 - 8) + 4 * (14 - 8) + 2 * Math.PI * 8, 6);
    const speed = turtleLoopLength(turtle) / turtle.periodSec;
    const step = lap[1] - lap[0];
    for (let i = 0; i < lap.length - 1; i += 1) {
      const a = turtlePose(lap[i], turtle, config.floor).position;
      const b = turtlePose(lap[i + 1], turtle, config.floor).position;
      expect(Math.hypot(b.x - a.x, b.z - a.z)).toBeCloseTo(speed * step, 2);
    }
    const xs = lap.map((time) => turtlePose(time, turtle, config.floor).position.x);
    const zs = lap.map((time) => turtlePose(time, turtle, config.floor).position.z);
    expect(Math.max(...xs)).toBeCloseTo(turtle.halfWidth, 3);
    expect(Math.min(...xs)).toBeCloseTo(-turtle.halfWidth, 3);
    expect(Math.max(...zs)).toBeCloseTo(turtle.halfDepth, 3);
    expect(Math.min(...zs)).toBeCloseTo(-turtle.halfDepth, 3);
  });

  it('keeps height above the sand, bobbing at most bob, well inside the glass', () => {
    const { tank } = config;
    for (const time of lap) {
      const { position } = turtlePose(time, turtle, config.floor);
      const above = position.y - floorHeight(position.x, position.z, config.floor);
      expect(above).toBeGreaterThanOrEqual(turtle.height - turtle.bob - 1e-9);
      expect(above).toBeLessThanOrEqual(turtle.height + turtle.bob + 1e-9);
      expect(Math.abs(position.x) + turtle.size).toBeLessThan(tank.halfWidth - tank.wallMargin);
      expect(Math.abs(position.z) + turtle.size).toBeLessThan(tank.halfDepth - tank.wallMargin);
    }
  });

  it('faces where it is going and turns smoothly', () => {
    for (let i = 0; i < lap.length - 1; i += 1) {
      const now = turtlePose(lap[i], turtle, config.floor);
      const next = turtlePose(lap[i + 1], turtle, config.floor);
      const dx = next.position.x - now.position.x;
      const dz = next.position.z - now.position.z;
      const length = Math.hypot(dx, dz);
      expect(-Math.sin(now.yaw)).toBeCloseTo(dx / length, 1);
      expect(-Math.cos(now.yaw)).toBeCloseTo(dz / length, 1);
      expect(Math.abs(wrap(next.yaw - now.yaw))).toBeLessThan(0.05);
    }
  });
});
