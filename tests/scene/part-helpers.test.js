import { describe, it, expect } from 'vitest';
import * as THREE from 'three';
import { paintGradientX } from '../../src/scene/part-helpers.js';

const channels = (attribute, i) => [attribute.getX(i), attribute.getY(i), attribute.getZ(i)];
const rgb = (hex) => {
  const color = new THREE.Color(hex);
  return [color.r, color.g, color.b];
};

describe('paintGradientX', () => {
  const stops = [0xfff3d6, 0xffaa00, 0xeb8200];

  it('paints the left edge the first stop and the right edge the last', () => {
    // A plane's first vertex is its top-left corner, its last the bottom-right one.
    const geometry = paintGradientX(new THREE.PlaneGeometry(4, 1, 8, 1), stops);
    const color = geometry.attributes.color;
    expect(color.count).toBe(geometry.attributes.position.count);
    channels(color, 0).forEach((value, k) => expect(value).toBeCloseTo(rgb(stops[0])[k]));
    channels(color, color.count - 1).forEach((value, k) => expect(value).toBeCloseTo(rgb(stops[2])[k]));
  });

  it('passes through the middle stop halfway along x', () => {
    const geometry = paintGradientX(new THREE.PlaneGeometry(4, 1, 8, 1), stops);
    const { position, color } = geometry.attributes;
    const middle = Array.from({ length: position.count }, (_, i) => i).find((i) => Math.abs(position.getX(i)) < 1e-6);
    channels(color, middle).forEach((value, k) => expect(value).toBeCloseTo(rgb(stops[1])[k]));
  });
});
