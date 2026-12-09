import { describe, it, expect } from 'vitest';
import { config } from '../../shared/config.js';
import { mulberry32 } from '../../src/game/scatter.js';
import { createKelpBladeGeometry, createKelp, spreadSlot } from '../../src/scene/kelp.js';

const { kelp, floor } = config;

// Groups a PlaneGeometry's vertices by row (shared y value) and returns, per row, the y and the
// x span (max x minus min x): with 1 x segment every row has exactly 2 vertices.
function rowSpans(position) {
  const rows = new Map();
  for (let i = 0; i < position.count; i += 1) {
    const y = position.getY(i);
    const x = position.getX(i);
    const key = y.toFixed(9);
    const row = rows.get(key) ?? { y, minX: Infinity, maxX: -Infinity };
    row.minX = Math.min(row.minX, x);
    row.maxX = Math.max(row.maxX, x);
    rows.set(key, row);
  }
  return [...rows.values()].sort((a, b) => a.y - b.y);
}

describe('createKelpBladeGeometry', () => {
  it('bases sit at y 0 and span kelp.width in x; tips sit at y 1 with x collapsed to a point', () => {
    const geometry = createKelpBladeGeometry(kelp);
    const rows = rowSpans(geometry.attributes.position);

    expect(rows[0].y).toBeCloseTo(0);
    expect(rows[0].maxX - rows[0].minX).toBeCloseTo(kelp.width);

    const last = rows[rows.length - 1];
    expect(last.y).toBeCloseTo(1);
    expect(last.maxX - last.minX).toBeLessThan(1e-6);
  });

  it('narrows every row versus the row below it', () => {
    const geometry = createKelpBladeGeometry(kelp);
    const rows = rowSpans(geometry.attributes.position);

    for (let i = 1; i < rows.length; i += 1) {
      const span = rows[i].maxX - rows[i].minX;
      const belowSpan = rows[i - 1].maxX - rows[i - 1].minX;
      expect(span).toBeLessThanOrEqual(belowSpan + 1e-9);
    }
  });

  it('keeps the plain taper width up to the tip-rounding zone', () => {
    const geometry = createKelpBladeGeometry(kelp);
    const rows = rowSpans(geometry.attributes.position);

    const beforeTip = rows.filter((row) => row.y <= 1 - kelp.tipRound + 1e-9);
    const row = beforeTip[beforeTip.length - 1];
    const expected = kelp.width * (1 - kelp.taper * row.y);
    expect(row.maxX - row.minX).toBeCloseTo(expected, 1);
  });

  it('shades the color attribute from baseShade at the base to full color at the tip', () => {
    const geometry = createKelpBladeGeometry(kelp);
    const position = geometry.attributes.position;
    const color = geometry.attributes.color;
    expect(color).toBeDefined();

    let minShade = Infinity;
    let maxShade = -Infinity;
    for (let i = 0; i < position.count; i += 1) {
      const y = position.getY(i);
      const shade = color.getX(i);
      expect(shade).toBeCloseTo(kelp.baseShade + (1 - kelp.baseShade) * y);
      minShade = Math.min(minShade, shade);
      maxShade = Math.max(maxShade, shade);
    }
    expect(minShade).toBeCloseTo(kelp.baseShade);
    expect(maxShade).toBeCloseTo(1);
  });
});

describe('createKelp', () => {
  it('gives one instance per blade, with a per-instance color, vertex colors and a paused sway uniform', () => {
    const rng = mulberry32(1);
    const spots = [{ x: 0, z: 0 }, { x: 5, z: 5 }, { x: -5, z: 5 }, { x: 5, z: -5 }];
    const { mesh, uniforms } = createKelp(spots, rng, floor, kelp);

    expect(mesh.count).toBe(spots.length * kelp.bladesPerClump);
    expect(mesh.instanceColor).not.toBeNull();
    expect(mesh.material.vertexColors).toBe(true);
    expect(uniforms.uTime.value).toBe(0);
  });
});

describe('spreadSlot (Plan 4b, low detail)', () => {
  it('puts every blade in its own slot, the even blades first', () => {
    for (const count of [1, 5, 6, 780]) {
      const slots = Array.from({ length: count }, (_, i) => spreadSlot(i, count));
      expect(new Set(slots).size).toBe(count);
      expect(Math.min(...slots)).toBe(0);
      expect(Math.max(...slots)).toBe(count - 1);
    }
  });

  it('keeps a blade of every clump in the first half of the slots', () => {
    const count = 260 * kelp.bladesPerClump;
    const half = Math.ceil(count / 2);
    for (let clump = 0; clump < count / kelp.bladesPerClump; clump += 1) {
      const blades = Array.from({ length: kelp.bladesPerClump }, (_, b) => spreadSlot(clump * kelp.bladesPerClump + b, count));
      expect(blades.some((slot) => slot < half), `clump ${clump}`).toBe(true);
    }
  });
});
