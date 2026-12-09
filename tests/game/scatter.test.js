import { describe, it, expect } from 'vitest';
import { mulberry32, scatter, cluster } from '../../src/game/scatter.js';

describe('mulberry32', () => {
  it('repeats the same sequence for the same seed', () => {
    const a = mulberry32(42);
    const b = mulberry32(42);
    for (let i = 0; i < 20; i += 1) expect(a()).toBe(b());
  });

  it('returns numbers in [0, 1)', () => {
    const rng = mulberry32(7);
    for (let i = 0; i < 1000; i += 1) {
      const value = rng();
      expect(value).toBeGreaterThanOrEqual(0);
      expect(value).toBeLessThan(1);
    }
  });
});

describe('scatter', () => {
  it('returns the requested count inside the bounds', () => {
    const points = scatter(50, mulberry32(1), { halfWidth: 10, halfDepth: 20 });
    expect(points).toHaveLength(50);
    for (const point of points) {
      expect(Math.abs(point.x)).toBeLessThanOrEqual(10);
      expect(Math.abs(point.z)).toBeLessThanOrEqual(20);
    }
  });

  it('keeps points out of avoided circles', () => {
    const avoid = [{ x: 0, z: 0, radius: 5 }];
    const points = scatter(100, mulberry32(2), { halfWidth: 20, halfDepth: 20, avoid });
    for (const point of points) expect(Math.hypot(point.x, point.z)).toBeGreaterThanOrEqual(5);
  });

  it('gives up instead of looping forever when every spot is blocked', () => {
    const avoid = [{ x: 0, z: 0, radius: 100 }];
    expect(scatter(10, mulberry32(3), { halfWidth: 1, halfDepth: 1, avoid })).toEqual([]);
  });
});

describe('cluster', () => {
  it('keeps points within the radius of the center', () => {
    const points = cluster(40, mulberry32(4), { x: 10, z: -5, radius: 6 });
    expect(points).toHaveLength(40);
    for (const point of points) expect(Math.hypot(point.x - 10, point.z + 5)).toBeLessThanOrEqual(6 + 1e-9);
  });

  it('keeps points out of avoided circles', () => {
    const avoid = [{ x: 10, z: -5, radius: 2 }];
    const points = cluster(40, mulberry32(5), { x: 10, z: -5, radius: 6 }, avoid);
    for (const point of points) expect(Math.hypot(point.x - 10, point.z + 5)).toBeGreaterThanOrEqual(2);
  });
});
