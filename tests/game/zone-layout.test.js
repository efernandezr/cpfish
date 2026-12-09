import { describe, it, expect } from 'vitest';
import { fencePosts, cropPositions } from '../../src/game/zone-layout.js';

describe('fencePosts', () => {
  it('returns evenly spaced points along a straight line, count = floor(distance / spacing) + 1', () => {
    const from = { x: 0, z: 0 };
    const to = { x: 10, z: 0 };
    const spacing = 2.5;
    const posts = fencePosts(from, to, spacing);
    expect(posts).toHaveLength(Math.floor(10 / spacing) + 1);
    posts.forEach((post, i) => {
      expect(post.x).toBeCloseTo(i * spacing, 5);
      expect(post.z).toBeCloseTo(0, 5);
    });
  });

  it('gives every post the same yaw, along the line direction', () => {
    const posts = fencePosts({ x: -10, z: 8 }, { x: 9, z: 10 }, 2.2);
    const yaws = new Set(posts.map((post) => Math.round(post.yaw * 1e6)));
    expect(yaws.size).toBe(1);
    expect(posts.length).toBeGreaterThan(1);
  });

  it('starts the line at from', () => {
    const from = { x: -10, z: 8 };
    const posts = fencePosts(from, { x: 9, z: 10 }, 2.2);
    expect(posts[0].x).toBeCloseTo(from.x, 5);
    expect(posts[0].z).toBeCloseTo(from.z, 5);
  });
});

describe('cropPositions', () => {
  const crops = { origin: { x: 0, z: 0 }, rows: 3, perRow: 4, spacing: 1, rowGap: 1 };
  const zone = { x: 0, z: 0 };

  it('returns rows * perRow points when nothing is avoided', () => {
    expect(cropPositions(crops, zone, [])).toHaveLength(crops.rows * crops.perRow);
  });

  it('drops points inside an avoid circle', () => {
    const avoid = [{ x: 0, z: 0, radius: 1.5 }];
    const points = cropPositions(crops, zone, avoid);
    expect(points.length).toBeLessThan(crops.rows * crops.perRow);
    for (const point of points) {
      expect(Math.hypot(point.x, point.z)).toBeGreaterThanOrEqual(1.5);
    }
  });

  it('keeps every crop position at least 3 units from piece 1 when piece 1 is passed as an avoid circle', () => {
    const piece1Position = { x: -36, z: -36 };
    const barnZone = { x: -34, z: -28 };
    const wideCrops = { origin: { x: 2, z: -12 }, rows: 5, perRow: 14, spacing: 0.9, rowGap: 1.4 };
    const avoid = [{ x: piece1Position.x, z: piece1Position.z, radius: 3 }];
    const points = cropPositions(wideCrops, barnZone, avoid);
    for (const point of points) {
      expect(Math.hypot(point.x - piece1Position.x, point.z - piece1Position.z)).toBeGreaterThanOrEqual(3);
    }
  });
});
