import { describe, it, expect } from 'vitest';
import { config } from '../../shared/config.js';
import { clamp, floorHeight, clampToTank } from '../../src/game/tank.js';

const { tank, floor } = config;

describe('clamp', () => {
  it('limits a value to the range', () => {
    expect(clamp(5, 0, 3)).toBe(3);
    expect(clamp(-1, 0, 3)).toBe(0);
    expect(clamp(2, 0, 3)).toBe(2);
  });
});

describe('floorHeight', () => {
  it('stays within 1.5 x amplitude everywhere', () => {
    for (let x = -80; x <= 80; x += 7) {
      for (let z = -80; z <= 80; z += 7) {
        expect(Math.abs(floorHeight(x, z, floor))).toBeLessThanOrEqual(floor.amplitude * 1.5 + 1e-9);
      }
    }
  });

  it('is flat when the amplitude is 0', () => {
    expect(floorHeight(12, -7, { amplitude: 0, frequency: 0.06 })).toBe(0);
  });
});

describe('clampToTank', () => {
  it('leaves a point inside the tank unchanged', () => {
    const point = { x: 3, y: 10, z: -4 };
    expect(clampToTank(point, tank, floor)).toEqual(point);
  });

  it('pushes a point back inside the walls', () => {
    const point = clampToTank({ x: 500, y: 10, z: -500 }, tank, floor);
    expect(point.x).toBe(tank.halfWidth - tank.wallMargin);
    expect(point.z).toBe(-(tank.halfDepth - tank.wallMargin));
  });

  it('keeps the point above the sand and below the ceiling', () => {
    const low = clampToTank({ x: 10, y: -50, z: 10 }, tank, floor);
    expect(low.y).toBeCloseTo(floorHeight(10, 10, floor) + tank.floorClearance);
    const high = clampToTank({ x: 10, y: 500, z: 10 }, tank, floor);
    expect(high.y).toBe(tank.ceilingY - tank.ceilingClearance);
  });
});

describe('piece placement', () => {
  for (const piece of config.pieces) {
    it(`piece ${piece.id} sits inside the walls, above the sand, within reach of the sub`, () => {
      const { x, y, z } = piece.position;
      expect(Math.abs(x)).toBeLessThanOrEqual(tank.halfWidth - tank.wallMargin);
      expect(Math.abs(z)).toBeLessThanOrEqual(tank.halfDepth - tank.wallMargin);
      const sand = floorHeight(x, z, floor);
      expect(y).toBeGreaterThan(sand + 0.5);
      // The sub cannot go lower than sand + floorClearance, so the piece must be within the trigger radius of that height.
      expect(sand + tank.floorClearance - y).toBeLessThan(config.pieceTrigger.radius);
    });
  }
});
