import { describe, it, expect } from 'vitest';
import { config } from '../../shared/config.js';
import { mantaPose } from '../../src/game/manta-path.js';

const manta = config.manta;
const wrap = (angle) => Math.atan2(Math.sin(angle), Math.cos(angle));
const lap = Array.from({ length: 601 }, (_, i) => (i / 600) * manta.periodSec);

describe('mantaPose', () => {
  it('comes back to the same place and heading after periodSec', () => {
    for (const time of [0, 7.3, 41]) {
      const now = mantaPose(time, manta);
      const later = mantaPose(time + manta.periodSec, manta);
      expect(later.position.x).toBeCloseTo(now.position.x, 6);
      expect(later.position.y).toBeCloseTo(now.position.y, 6);
      expect(later.position.z).toBeCloseTo(now.position.z, 6);
      expect(wrap(later.yaw - now.yaw)).toBeCloseTo(0, 6);
    }
  });

  it('flies a figure eight 2a wide and b deep, crossing the middle of the tank', () => {
    const xs = lap.map((time) => mantaPose(time, manta).position.x);
    const zs = lap.map((time) => mantaPose(time, manta).position.z);
    expect(Math.max(...xs)).toBeCloseTo(manta.a, 3);
    expect(Math.min(...xs)).toBeCloseTo(-manta.a, 3);
    expect(Math.max(...zs)).toBeCloseTo(manta.b / 2, 3);
    expect(Math.min(...zs)).toBeCloseTo(-manta.b / 2, 3);
    expect(mantaPose(0, manta).position).toEqual({ x: 0, y: manta.height, z: 0 });
  });

  it('keeps the whole ray, wing tips included, inside the tank and below the surface', () => {
    const { tank } = config;
    for (const time of lap) {
      const { position } = mantaPose(time, manta);
      expect(Math.abs(position.x) + manta.size / 2).toBeLessThan(tank.halfWidth - tank.wallMargin);
      expect(Math.abs(position.z) + manta.size / 2).toBeLessThan(tank.halfDepth - tank.wallMargin);
      expect(position.y + manta.size / 2).toBeLessThan(tank.ceilingY - tank.ceilingClearance);
      expect(position.y).toBeGreaterThan(manta.height - manta.bob - 1e-9);
    }
  });

  it('faces where it is going', () => {
    for (const time of [0, 5, 15, 22.5, 37, 52]) {
      const now = mantaPose(time, manta);
      const next = mantaPose(time + 0.01, manta);
      const dx = next.position.x - now.position.x;
      const dz = next.position.z - now.position.z;
      const length = Math.hypot(dx, dz);
      expect(-Math.sin(now.yaw)).toBeCloseTo(dx / length, 2);
      expect(-Math.cos(now.yaw)).toBeCloseTo(dz / length, 2);
    }
  });

  it('turns smoothly, never jumping its heading between frames', () => {
    for (let i = 0; i < lap.length - 1; i += 1) {
      const turn = Math.abs(wrap(mantaPose(lap[i + 1], manta).yaw - mantaPose(lap[i], manta).yaw));
      expect(turn).toBeLessThan(0.1);
    }
  });
});
