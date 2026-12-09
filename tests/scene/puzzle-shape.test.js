import { describe, it, expect } from 'vitest';
import * as THREE from 'three';
import { config } from '../../shared/config.js';
import { puzzleOutline, puzzleGeometry } from '../../src/scene/puzzle-shape.js';

const puzzle = config.pieceModel.puzzle;
const neck = 0.6 * puzzle.knob;
const reach = Math.sqrt(puzzle.knob ** 2 - neck ** 2) + puzzle.knob;

describe('puzzleOutline', () => {
  const points = puzzleOutline(puzzle);
  const xs = points.map((p) => p.x);
  const ys = points.map((p) => p.y);

  it('has knobs out of the top and right edges and sockets into the left and bottom edges', () => {
    expect(Math.max(...xs)).toBeCloseTo(puzzle.size / 2 + reach, 3);
    expect(Math.max(...ys)).toBeCloseTo(puzzle.size / 2 + reach, 3);
    expect(Math.min(...xs)).toBeCloseTo(-puzzle.size / 2, 6);
    expect(Math.min(...ys)).toBeCloseTo(-puzzle.size / 2, 6);
    // The sockets reach into the square as far as the knobs reach out of it.
    const leftEdge = points.filter((p) => Math.abs(p.y) < neck && p.x < 0);
    expect(Math.max(...leftEdge.map((p) => p.x))).toBeCloseTo(-puzzle.size / 2 + reach, 3);
  });

  it('is a closed counterclockwise polygon with no repeated point', () => {
    expect(THREE.ShapeUtils.isClockWise(points.map((p) => new THREE.Vector2(p.x, p.y)))).toBe(false);
    for (let i = 0; i < points.length; i += 1) {
      const next = points[(i + 1) % points.length];
      expect(Math.hypot(next.x - points[i].x, next.y - points[i].y)).toBeGreaterThan(1e-6);
    }
  });
});

describe('puzzleGeometry', () => {
  it('has the expected bounding size, centered on the origin', () => {
    const geometry = puzzleGeometry(puzzle);
    geometry.computeBoundingBox();
    const size = geometry.boundingBox.getSize(new THREE.Vector3());
    const center = geometry.boundingBox.getCenter(new THREE.Vector3());
    expect(size.x).toBeCloseTo(puzzle.size + reach + 2 * puzzle.bevel, 2);
    expect(size.y).toBeCloseTo(puzzle.size + reach + 2 * puzzle.bevel, 2);
    expect(size.z).toBeCloseTo(puzzle.depth + 2 * puzzle.bevel, 3);
    expect(center.length()).toBeLessThan(1e-6);
  });
});
