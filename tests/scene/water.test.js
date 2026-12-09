import { describe, it, expect } from 'vitest';
import * as THREE from 'three';
import { config } from '../../shared/config.js';
import { createWater } from '../../src/scene/water.js';

describe('createWater', () => {
  it('adds no backdrop: the aquarium walls and surface close the tank, so only the shafts are added', () => {
    const scene = new THREE.Scene();
    const water = createWater(scene, config);
    expect(water.backdrop).toBeUndefined();
    expect(scene.children).toHaveLength(config.water.shafts);
  });

  it('brings every shaft down from the water surface', () => {
    const { shafts } = createWater(new THREE.Scene(), config);
    for (const shaft of shafts) {
      shaft.geometry.computeBoundingBox();
      expect(shaft.geometry.boundingBox.max.y).toBeCloseTo(config.tank.ceilingY);
      expect(shaft.geometry.boundingBox.min.y).toBeCloseTo(0);
    }
  });

  it('adds one shaft mesh per config.water.shafts, each a child of the scene', () => {
    const scene = new THREE.Scene();
    const { shafts } = createWater(scene, config);
    expect(shafts.length).toBe(config.water.shafts);
    for (const shaft of shafts) expect(scene.children).toContain(shaft);
  });

  it('adds no shafts when config.water.shaftsEnabled is false', () => {
    const scene = new THREE.Scene();
    const lowDetail = { ...config, water: { ...config.water, shaftsEnabled: false } };
    const { shafts } = createWater(scene, lowDetail);
    expect(shafts.length).toBe(0);
  });

  it('updates without throwing', () => {
    const scene = new THREE.Scene();
    const { update } = createWater(scene, config);
    expect(() => update(1.5)).not.toThrow();
  });
});
