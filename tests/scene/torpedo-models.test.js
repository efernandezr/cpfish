import { describe, it, expect } from 'vitest';
import * as THREE from 'three';
import { config } from '../../shared/config.js';
import { createTorpedoModels } from '../../src/scene/torpedo-models.js';

const torpedo = (id, x, direction = { x: 0, y: 0, z: -1 }) => ({
  id,
  position: { x, y: 8, z: 0 },
  direction,
  travelled: 0,
  targetId: null,
});
const make = () => createTorpedoModels(config.torpedoes, config.torpedoModel);

describe('createTorpedoModels', () => {
  it('holds one instanced pool of torpedoes and a shared bubble trail', () => {
    const { group } = make();
    const bodies = group.getObjectByName('torpedo-bodies');
    expect(bodies.isInstancedMesh).toBe(true);
    expect(bodies.instanceMatrix.count).toBe(config.torpedoes.pool);
    expect(bodies.count).toBe(0);
    expect(group.getObjectByName('torpedo-trail').isInstancedMesh).toBe(true);
  });

  it('draws one instance per torpedo in flight, pointing along its direction', () => {
    const models = make();
    models.update([torpedo(1, 0, { x: 1, y: 0, z: 0 }), torpedo(2, 3)], 1 / 60);
    const bodies = models.group.getObjectByName('torpedo-bodies');
    expect(bodies.count).toBe(2);
    const matrix = new THREE.Matrix4();
    bodies.getMatrixAt(0, matrix);
    expect(new THREE.Vector3(0, 0, -1).transformDirection(matrix).x).toBeCloseTo(1);
  });

  it('leaves bubbles behind a moving torpedo that fade once it is gone', () => {
    const models = make();
    for (let i = 0; i < 20; i += 1) models.update([torpedo(1, i * 0.2)], 1 / 60);
    const trail = models.group.getObjectByName('torpedo-trail');
    expect(trail.userData.alive).toBeGreaterThan(0);
    models.update([], config.torpedoModel.trail.lifeSec + 0.1);
    expect(trail.userData.alive).toBe(0);
  });

  it('is about torpedoModel.length long and within its triangle budget', () => {
    const bodies = make().group.getObjectByName('torpedo-bodies');
    bodies.geometry.computeBoundingBox();
    const size = new THREE.Vector3();
    bodies.geometry.boundingBox.getSize(size);
    expect(Math.abs(size.z - config.torpedoModel.length)).toBeLessThanOrEqual(0.15);
    const { geometry } = bodies;
    const triangles = (geometry.index ? geometry.index.count : geometry.attributes.position.count) / 3;
    expect(triangles).toBeLessThanOrEqual(config.torpedoModel.maxTriangles);
  });
});
