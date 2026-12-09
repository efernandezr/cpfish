import { describe, it, expect } from 'vitest';
import * as THREE from 'three';
import { config } from '../../shared/config.js';
import { ringTrails } from '../../src/game/rings.js';
import { createRingModels } from '../../src/scene/rings.js';

const rings = ringTrails(config);
const look = config.rings;
const at = (models, index) => {
  const matrix = new THREE.Matrix4();
  models.mesh.getMatrixAt(index, matrix);
  const scale = new THREE.Vector3().setFromMatrixColumn(matrix, 0).length();
  return { position: new THREE.Vector3().setFromMatrixPosition(matrix), scale, matrix };
};

describe('createRingModels', () => {
  it('draws all 30 rings from one instanced torus: 1 draw call', () => {
    const models = createRingModels(rings, look);
    expect(models.mesh.isInstancedMesh).toBe(true);
    expect(models.mesh.count).toBe(30);
    let drawn = 0;
    models.mesh.traverse((child) => {
      if (child.isMesh || child.isPoints) drawn += 1;
    });
    expect(drawn).toBe(1);
    const box = new THREE.Box3().setFromBufferAttribute(models.mesh.geometry.attributes.position);
    expect(box.max.x).toBeCloseTo(look.model.radius + look.model.tube, 2);
  });

  it('paints Sun Orange core light with Sun Orange bright stripes, and glows faintly', () => {
    const models = createRingModels(rings, look);
    const { color } = models.mesh.geometry.attributes;
    const seen = new Set();
    for (let i = 0; i < color.count; i += 1) seen.add(new THREE.Color(color.getX(i), color.getY(i), color.getZ(i)).getHex());
    expect([...seen].sort()).toEqual([look.model.color, look.model.stripe].sort());
    expect(models.mesh.material.vertexColors).toBe(true);
    expect(models.mesh.material.emissive.getHex()).toBe(look.model.emissive);
    expect(models.mesh.material.emissiveIntensity).toBe(look.model.emissiveIntensity);
  });

  it('puts every ring at its place, facing along its trail', () => {
    const models = createRingModels(rings, look);
    models.update(0);
    rings.forEach((ring, i) => {
      const { position, scale, matrix } = at(models, i);
      expect(position.x).toBeCloseTo(ring.position.x);
      expect(position.y).toBeCloseTo(ring.position.y);
      expect(position.z).toBeCloseTo(ring.position.z);
      expect(scale).toBeCloseTo(1);
      // The torus's axis (local Z) lies along the ring's heading.
      const axis = new THREE.Vector3().setFromMatrixColumn(matrix, 2).normalize();
      expect(Math.abs(axis.x * -Math.sin(ring.yaw) + axis.z * -Math.cos(ring.yaw))).toBeCloseTo(1, 5);
    });
  });

  it('shrinks a passed ring to nothing over shrinkSec of tank time, and brings it back on reset', () => {
    const models = createRingModels(rings, look);
    models.markPassed(rings[3].id, 10);
    models.update(10 + look.shrinkSec / 2);
    expect(at(models, 3).scale).toBeCloseTo(0.5);
    expect(at(models, 4).scale).toBeCloseTo(1);
    models.update(10 + look.shrinkSec);
    expect(at(models, 3).scale).toBeCloseTo(0);
    models.update(60);
    expect(at(models, 3).scale).toBe(0);
    models.reset();
    models.update(61);
    expect(at(models, 3).scale).toBeCloseTo(1);
  });

  it('spins with the tank time and holds still when it does', () => {
    const models = createRingModels(rings, look);
    models.update(2);
    const still = at(models, 0).matrix.clone();
    models.update(2);
    expect(at(models, 0).matrix.equals(still)).toBe(true);
    models.update(2.5);
    expect(at(models, 0).matrix.equals(still)).toBe(false);
  });
});
