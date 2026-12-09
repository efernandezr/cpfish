// @vitest-environment jsdom
import { describe, it, expect } from 'vitest';
import { readFileSync } from 'node:fs';
import * as THREE from 'three';
import { svgShapesFromText, extrudeShapes } from '../../src/scene/svg-shapes.js';

const lynxText = readFileSync('public/brand/lynx-logo.svg', 'utf8');

describe('svgShapesFromText', () => {
  it('splits the Lynx logo into the eye, one star inside it, and the wordmark', () => {
    const entries = svgShapesFromText(lynxText);
    expect(entries.length).toBeGreaterThanOrEqual(3);
    for (const entry of entries) {
      expect(entry.shape).toBeInstanceOf(THREE.Shape);
      expect(entry.box).toBeInstanceOf(THREE.Box2);
      expect(entry.area).toBeGreaterThan(0);
    }
    const largest = entries.reduce((a, b) => (b.area > a.area ? b : a));
    expect(largest.box.max.x).toBeLessThan(60);
    const inside = entries.filter((entry) => entry !== largest && largest.box.containsBox(entry.box));
    expect(inside).toHaveLength(1);
    expect(entries.some((entry) => entry.box.min.x >= 60)).toBe(true);
  });

  it('skips paths inside defs, masks and clip paths', () => {
    const text =
      '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 10 10"><defs><clipPath id="c"><rect width="10" height="10"/></clipPath></defs>' +
      '<path d="M1 1H4V4H1Z"/></svg>';
    const entries = svgShapesFromText(text);
    expect(entries).toHaveLength(1);
    expect(entries[0].area).toBeCloseTo(9);
  });
});

describe('extrudeShapes', () => {
  it('extrudes the shapes into one geometry, scaled, upright and centered on the origin', () => {
    const entries = svgShapesFromText(lynxText);
    const scale = 0.02;
    const geometry = extrudeShapes(
      entries.map((entry) => entry.shape),
      { depth: 0.1, scale },
    );
    expect(geometry.attributes.position).toBeDefined();
    geometry.computeBoundingBox();
    const center = geometry.boundingBox.getCenter(new THREE.Vector3());
    expect(Math.abs(center.x)).toBeLessThan(0.01);
    expect(Math.abs(center.y)).toBeLessThan(0.01);
    expect(Math.abs(center.z)).toBeLessThan(0.01);
    const size = geometry.boundingBox.getSize(new THREE.Vector3());
    expect(size.x).toBeCloseTo(173 * scale, 1);
    expect(size.z).toBeCloseTo(0.1);
  });

  it('stands the shapes upright: SVG y runs down, the geometry y runs up', () => {
    // A triangle whose point is at the top of the SVG (small y).
    const [entry] = svgShapesFromText('<svg xmlns="http://www.w3.org/2000/svg"><path d="M5 0L10 10H0Z"/></svg>');
    const geometry = extrudeShapes([entry.shape], { depth: 1, scale: 1 });
    const position = geometry.attributes.position;
    let top = { y: -Infinity, x: 0 };
    for (let i = 0; i < position.count; i += 1) if (position.getY(i) > top.y) top = { y: position.getY(i), x: position.getX(i) };
    expect(top.x).toBeCloseTo(0);
    expect(top.y).toBeCloseTo(5);
  });

  it('keeps faces pointing outward, so the front cap faces +Z', () => {
    const [entry] = svgShapesFromText('<svg xmlns="http://www.w3.org/2000/svg"><path d="M0 0H10V10H0Z"/></svg>');
    const geometry = extrudeShapes([entry.shape], { depth: 1, scale: 1 });
    const position = geometry.attributes.position;
    const a = new THREE.Vector3();
    const b = new THREE.Vector3();
    const c = new THREE.Vector3();
    const triangle = new THREE.Triangle();
    const normal = new THREE.Vector3();
    let frontFacesPlusZ = 0;
    const index = geometry.index;
    const vertex = (i) => (index ? index.getX(i) : i);
    const count = index ? index.count : position.count;
    for (let i = 0; i < count; i += 3) {
      a.fromBufferAttribute(position, vertex(i));
      b.fromBufferAttribute(position, vertex(i + 1));
      c.fromBufferAttribute(position, vertex(i + 2));
      if (a.z > 0.49 && b.z > 0.49 && c.z > 0.49) {
        triangle.set(a, b, c).getNormal(normal);
        if (normal.z > 0.99) frontFacesPlusZ += 1;
        else frontFacesPlusZ -= 1000;
      }
    }
    expect(frontFacesPlusZ).toBeGreaterThan(0);
  });

  it('can center on a given point in SVG units, so parts of one logo stay in place', () => {
    const [entry] = svgShapesFromText('<svg xmlns="http://www.w3.org/2000/svg"><path d="M0 0H10V10H0Z"/></svg>');
    const geometry = extrudeShapes([entry.shape], { depth: 1, scale: 1, center: { x: 20, y: 5 } });
    geometry.computeBoundingBox();
    expect(geometry.boundingBox.min.x).toBeCloseTo(-20);
    expect(geometry.boundingBox.max.x).toBeCloseTo(-10);
    expect(geometry.boundingBox.min.y).toBeCloseTo(-5);
    expect(geometry.boundingBox.max.y).toBeCloseTo(5);
  });
});
