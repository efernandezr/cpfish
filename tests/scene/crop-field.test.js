import { describe, it, expect } from 'vitest';
import * as THREE from 'three';
import { config } from '../../shared/config.js';
import { floorHeight } from '../../src/game/tank.js';
import { createCropField } from '../../src/scene/crop-field.js';

const spots = [{ x: 1, z: 2 }, { x: 3, z: 4 }, { x: -5, z: 6 }];
const uniforms = () => ({ uTime: { value: 0 }, uGrowth: { value: 0.3 } });

describe('createCropField', () => {
  it('plants one stalk per spot on the sand, named, holding the growth uniform', () => {
    const u = uniforms();
    const mesh = createCropField(spots, config.environment.crop, config.floor, 1, u, 'crop-field:test');
    expect(mesh.isInstancedMesh).toBe(true);
    expect(mesh.count).toBe(spots.length);
    expect(mesh.name).toBe('crop-field:test');
    expect(mesh.userData.growth).toBe(u.uGrowth);
    const matrix = new THREE.Matrix4();
    const position = new THREE.Vector3();
    spots.forEach((spot, i) => {
      mesh.getMatrixAt(i, matrix);
      position.setFromMatrixPosition(matrix);
      expect(position.x).toBeCloseTo(spot.x);
      expect(position.z).toBeCloseTo(spot.z);
      expect(position.y).toBeCloseTo(floorHeight(spot.x, spot.z, config.floor) - 0.1);
    });
  });

  it('defaults its name to crop-field', () => {
    expect(createCropField(spots, config.environment.crop, config.floor, 1, uniforms()).name).toBe('crop-field');
  });

  it('builds stalks with their base at y 0, so growth raises them from the sand', () => {
    const mesh = createCropField(spots, config.environment.crop, config.floor, 1, uniforms());
    mesh.geometry.computeBoundingBox();
    expect(mesh.geometry.boundingBox.min.y).toBeCloseTo(0);
  });

  it('scales every stalk by uGrowth in the shader and shares both uniforms', () => {
    const u = uniforms();
    const mesh = createCropField(spots, config.environment.crop, config.floor, 1, u);
    const shader = { uniforms: {}, vertexShader: '#include <begin_vertex>' };
    mesh.material.onBeforeCompile(shader);
    expect(shader.uniforms.uGrowth).toBe(u.uGrowth);
    expect(shader.uniforms.uTime).toBe(u.uTime);
    expect(shader.vertexShader).toContain('transformed *= uGrowth;');
  });
});
