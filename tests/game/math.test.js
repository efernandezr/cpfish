import { describe, it, expect } from 'vitest';
import { smoothstep, add, sub, scale, dot, length, hexColor } from '../../src/game/math.js';

describe('vector helpers', () => {
  const a = { x: 1, y: 2, z: 3 };
  const b = { x: 4, y: -1, z: 2 };

  it('adds a vector componentwise', () => {
    expect(add(a, b)).toEqual({ x: 5, y: 1, z: 5 });
  });

  it('subtracts a vector componentwise', () => {
    expect(sub(a, b)).toEqual({ x: -3, y: 3, z: 1 });
  });

  it('scales a vector by a scalar', () => {
    expect(scale(a, 2)).toEqual({ x: 2, y: 4, z: 6 });
  });

  it('takes the dot product of two vectors', () => {
    expect(dot(a, b)).toBe(1 * 4 + 2 * -1 + 3 * 2);
  });

  it('gives the length of a vector', () => {
    expect(length({ x: 3, y: 4, z: 0 })).toBe(5);
  });
});

describe('smoothstep', () => {
  it('passes through the ends and the midpoint', () => {
    expect(smoothstep(0)).toBe(0);
    expect(smoothstep(1)).toBe(1);
    expect(smoothstep(0.5)).toBeCloseTo(0.5);
  });

  it('eases in and out: slower than linear near the ends, faster in the middle', () => {
    expect(smoothstep(0.1)).toBeLessThan(0.1);
    expect(smoothstep(0.9)).toBeGreaterThan(0.9);
  });

  it('matches t * t * (3 - 2 * t)', () => {
    for (const t of [0, 0.2, 0.4, 0.6, 0.8, 1]) {
      expect(smoothstep(t)).toBeCloseTo(t * t * (3 - 2 * t));
    }
  });
});

describe('hexColor', () => {
  it('formats a number as a lowercase, zero-padded CSS hex color', () => {
    expect(hexColor(0xe0106a)).toBe('#e0106a');
    expect(hexColor(0x0)).toBe('#000000');
    expect(hexColor(0xff)).toBe('#0000ff');
  });
});
