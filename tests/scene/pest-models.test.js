import { describe, it, expect } from 'vitest';
import * as THREE from 'three';
import { config } from '../../shared/config.js';
import { createPestModels } from '../../src/scene/pest-models.js';

const CAPACITY = config.pieces.length * config.pests.perSwarm;
const make = () => createPestModels(config.pests, config.pestModel, { capacity: CAPACITY });
const pest = (id, kind, fields = {}) => ({
  id,
  kind,
  position: { x: id, y: 3, z: 0 },
  velocity: { x: 1, y: 0, z: 0 },
  fade: 1,
  status: 'alive',
  ...fields,
});
const triangles = (mesh) =>
  (mesh.geometry.index ? mesh.geometry.index.count : mesh.geometry.attributes.position.count) / 3;

describe('createPestModels', () => {
  it('builds a body and an eyes InstancedMesh per kind, plus the bursts', () => {
    const { group } = make();
    for (const kind of config.pests.kinds) {
      for (const name of [`pest-${kind}`, `pest-${kind}-eyes`]) {
        const mesh = group.getObjectByName(name);
        expect(mesh.isInstancedMesh, name).toBe(true);
        expect(mesh.instanceMatrix.count).toBe(CAPACITY);
        expect(mesh.count).toBe(0);
        expect(mesh.frustumCulled).toBe(false);
      }
    }
    expect(group.getObjectByName('pest-bursts').isInstancedMesh).toBe(true);
  });

  it('draws each visible pest in its kind, with eyes, and fades it', () => {
    const models = make();
    models.update(
      [pest(1, 'locust'), pest(2, 'locust'), pest(3, 'aphid'), pest(4, 'weed', { status: 'scatter', fade: 0.3 })],
      1,
      1 / 60,
    );
    const count = (name) => models.group.getObjectByName(name).count;
    expect([count('pest-locust'), count('pest-aphid'), count('pest-weed')]).toEqual([2, 1, 1]);
    expect([count('pest-locust-eyes'), count('pest-aphid-eyes'), count('pest-weed-eyes')]).toEqual([2, 1, 1]);
    expect(models.group.getObjectByName('pest-weed').geometry.attributes.aFade.getX(0)).toBeCloseTo(0.3);
    expect(models.group.getObjectByName('pest-weed-eyes').geometry.attributes.aFade.getX(0)).toBeCloseTo(0.3);
  });

  it('turns a pest to face where it is going', () => {
    const models = make();
    models.update([pest(1, 'aphid', { velocity: { x: 2, y: 0, z: 0 } })], 0, 1 / 60);
    const matrix = new THREE.Matrix4();
    models.group.getObjectByName('pest-aphid').getMatrixAt(0, matrix);
    const nose = new THREE.Vector3(0, 0, -1).transformDirection(matrix);
    expect(nose.x).toBeCloseTo(1, 1);
  });

  it('keeps each kind about 1 unit across and within the triangle budget', () => {
    const { group } = make();
    for (const kind of config.pests.kinds) {
      const body = group.getObjectByName(`pest-${kind}`);
      const eyes = group.getObjectByName(`pest-${kind}-eyes`);
      body.geometry.computeBoundingBox();
      const size = new THREE.Vector3();
      body.geometry.boundingBox.getSize(size);
      const across = Math.max(size.x, size.y, size.z);
      expect(across, kind).toBeGreaterThanOrEqual(0.8);
      expect(across, kind).toBeLessThanOrEqual(1.3);
      expect(triangles(body) + triangles(eyes), kind).toBeLessThanOrEqual(config.pestModel.maxTrianglesPerKind);
    }
  });

  it('pops a burst that dies out after its life', () => {
    const models = make();
    const bursts = models.group.getObjectByName('pest-bursts');
    models.burst({ x: 0, y: 3, z: 0 });
    models.update([], 0, 0.01);
    expect(bursts.userData.alive).toBe(config.pestModel.burst.particles);
    models.update([], 0, config.pestModel.burst.lifeSec);
    expect(bursts.userData.alive).toBe(0);
  });
});
