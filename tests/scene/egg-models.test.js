import { describe, it, expect } from 'vitest';
import * as THREE from 'three';
import { config } from '../../shared/config.js';
import { createEggModels } from '../../src/scene/egg-models.js';

// Just enough of a 2D canvas for the radial halo texture.
function fakeDoc() {
  return {
    createElement() {
      const context = { fillStyle: '', createRadialGradient: () => ({ addColorStop() {} }), fillRect() {} };
      return { width: 0, height: 0, getContext: () => context };
    },
  };
}

const look = config.eggModel;
const make = () => createEggModels(config.eggs, look, { doc: fakeDoc() });
const shells = (models) => models.group.getObjectByName('golden-eggs-shells');
const glow = (models, id) => models.group.getObjectByName(`golden-egg-${id}-glow`);
const shellAt = (models, index) => {
  const matrix = new THREE.Matrix4();
  shells(models).getMatrixAt(index, matrix);
  // The scale from the matrix's columns (decompose reports 1 for a matrix scaled to 0).
  const scale = new THREE.Vector3(...[0, 1, 2].map((column) => new THREE.Vector3().setFromMatrixColumn(matrix, column).length()));
  return { position: new THREE.Vector3().setFromMatrixPosition(matrix), scale };
};

describe('createEggModels', () => {
  it('draws every egg from one instanced gold shell, plus one gold halo each', () => {
    const models = make();
    expect(shells(models).isInstancedMesh).toBe(true);
    expect(shells(models).count).toBe(config.eggs.length);
    expect(shells(models).material.metalness).toBe(look.metalness);
    let drawn = 0;
    models.group.traverse((child) => {
      if (child.isMesh || child.isSprite) drawn += 1;
    });
    expect(drawn).toBe(1 + config.eggs.length);
    for (const egg of config.eggs) expect(glow(models, egg.id).material.color.getHex()).toBe(look.haloColor);
  });

  it('stands each egg at its place, a stretched sphere, bobbing within bobHeight', () => {
    const models = make();
    const box = new THREE.Box3().setFromBufferAttribute(shells(models).geometry.attributes.position);
    const size = box.getSize(new THREE.Vector3());
    expect(size.y / size.x).toBeCloseTo(look.stretch, 2);
    for (const time of [0, 0.7, 2.1]) {
      models.update(time, 0);
      config.eggs.forEach((egg, i) => {
        const { position } = shellAt(models, i);
        expect(position.x).toBeCloseTo(egg.position.x);
        expect(position.z).toBeCloseTo(egg.position.z);
        expect(Math.abs(position.y - egg.position.y)).toBeLessThanOrEqual(look.bobHeight + 1e-9);
      });
    }
  });

  it('pulses the glow with the tank time', () => {
    const models = make();
    const intensities = [0, 0.3, 0.6].map((time) => {
      models.update(time, 0);
      return shells(models).material.emissiveIntensity;
    });
    expect(new Set(intensities).size).toBe(3);
    for (const value of intensities) {
      expect(value).toBeGreaterThanOrEqual(look.emissiveBase - look.emissiveRange - 1e-9);
      expect(value).toBeLessThanOrEqual(look.emissiveBase + look.emissiveRange + 1e-9);
    }
  });

  it('makes a found egg vanish with a sparkle: the halo swells and fades over sparkleSec, then hides', () => {
    const models = make();
    models.markFound(1);
    expect(models.isFound(1)).toBe(true);
    models.update(1, look.sparkleSec / 2);
    expect(shellAt(models, 0).scale.length()).toBe(0);
    expect(shellAt(models, 1).scale.x).toBeCloseTo(1);
    expect(glow(models, 1).scale.x).toBeGreaterThan(look.haloScale);
    expect(glow(models, 1).material.opacity).toBeLessThan(look.haloOpacity);
    expect(glow(models, 1).visible).toBe(true);
    models.update(1.5, look.sparkleSec);
    expect(glow(models, 1).visible).toBe(false);
    expect(glow(models, 2).visible).toBe(true);
  });

  it('holds the sparkle still while the tank is stopped (no tank time passes)', () => {
    const models = make();
    models.markFound(2);
    models.update(1, look.sparkleSec / 4);
    const scale = glow(models, 2).scale.x;
    models.update(1, 0);
    expect(glow(models, 2).scale.x).toBe(scale);
  });

  it('brings every egg back on reset', () => {
    const models = make();
    models.markFound(1);
    models.update(1, look.sparkleSec * 2);
    models.reset();
    expect(models.isFound(1)).toBe(false);
    expect(glow(models, 1).visible).toBe(true);
    expect(glow(models, 1).material.opacity).toBe(look.haloOpacity);
    expect(shellAt(models, 0).scale.x).toBeCloseTo(1);
  });
});
