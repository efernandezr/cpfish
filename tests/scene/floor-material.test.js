import { describe, it, expect } from 'vitest';
import * as THREE from 'three';
import { config } from '../../shared/config.js';
import { createFloorMaterial } from '../../src/scene/floor-material.js';

const { render, lighting } = config;

describe('createFloorMaterial', () => {
  it('reads the two sand colors and the grain strength from config', () => {
    const lightPosition = new THREE.Vector3(lighting.sunPosition.x, lighting.sunPosition.y, lighting.sunPosition.z);
    const material = createFloorMaterial(render, lightPosition, lighting.warmGlow);
    const { uSand, uSandDark, uGrainStrength } = material.uniforms;
    expect(uSand.value.equals(new THREE.Color(render.sand.light))).toBe(true);
    expect(uSandDark.value.equals(new THREE.Color(render.sand.dark))).toBe(true);
    expect(uGrainStrength.value).toBe(render.sand.grainStrength);
  });

  it('fogs the sand like the rest of the tank', () => {
    const lightPosition = new THREE.Vector3(lighting.sunPosition.x, lighting.sunPosition.y, lighting.sunPosition.z);
    const material = createFloorMaterial(render, lightPosition, lighting.warmGlow);
    expect(material.fog).toBe(true);
  });
});
