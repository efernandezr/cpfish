import { describe, it, expect } from 'vitest';
import { config } from '../../shared/config.js';
import { jellyHomes, jellyPoses } from '../../src/game/jelly-drift.js';

const jellyfish = config.jellyfish;
const times = Array.from({ length: 801 }, (_, i) => (i / 800) * jellyfish.riseSec * 2);

describe('jellyfish drift', () => {
  it('places seven jellyfish around the back left corner, each with its own phase', () => {
    const homes = jellyHomes(jellyfish);
    expect(homes).toHaveLength(7);
    expect(new Set(homes.map((home) => home.phase)).size).toBe(7);
    for (const home of homes) {
      expect(Math.hypot(home.x - jellyfish.center.x, home.z - jellyfish.center.z)).toBeLessThanOrEqual(jellyfish.spread + 1e-9);
    }
    expect(jellyfish.center.x).toBeLessThan(0);
    expect(jellyfish.center.z).toBeLessThan(0);
  });

  it('rises and sinks between minY and maxY on each own phase, and never crosses the glass', () => {
    const { tank } = config;
    for (const time of times) {
      for (const { position } of jellyPoses(time, jellyfish)) {
        expect(position.y).toBeGreaterThanOrEqual(jellyfish.minY - 1e-9);
        expect(position.y).toBeLessThanOrEqual(jellyfish.maxY + 1e-9);
        expect(position.y + jellyfish.size / 2).toBeLessThan(tank.ceilingY - tank.ceilingClearance);
        expect(Math.abs(position.x) + jellyfish.size).toBeLessThan(tank.halfWidth - tank.wallMargin);
        expect(Math.abs(position.z) + jellyfish.size).toBeLessThan(tank.halfDepth - tank.wallMargin);
      }
    }
    const heights = (time) => jellyPoses(time, jellyfish).map((jelly) => jelly.position.y);
    expect(new Set(heights(5).map((y) => y.toFixed(3))).size).toBe(7);
    // One rise and fall every riseSec.
    heights(3).forEach((y, i) => expect(heights(3 + jellyfish.riseSec)[i]).toBeCloseTo(y, 6));
  });

  it('holds still when the time does', () => {
    expect(jellyPoses(12.5, jellyfish)).toEqual(jellyPoses(12.5, jellyfish));
  });
});
