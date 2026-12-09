import { describe, it, expect } from 'vitest';
import * as THREE from 'three';
import { config } from '../../shared/config.js';
import { mulberry32 } from '../../src/game/scatter.js';
import { createReef } from '../../src/scene/reef.js';

describe('createReef', () => {
  it('builds branch coral, tube coral and starfish as named, instance-colored meshes with the right counts', () => {
    const { reef } = config;
    const rng = mulberry32(config.environment.seed);
    const group = createReef(rng, config);

    const branch = group.getObjectByName('branch-coral');
    const tube = group.getObjectByName('tube-coral');
    const starfish = group.getObjectByName('starfish');
    expect(branch).toBeDefined();
    expect(tube).toBeDefined();
    expect(starfish).toBeDefined();

    expect(branch.count).toBe(reef.clusters * Math.ceil(reef.perCluster / 2));
    expect(tube.count).toBe(reef.clusters * Math.floor(reef.perCluster / 2));
    expect(starfish.count).toBe(reef.starfish);

    for (const mesh of [branch, tube, starfish]) expect(mesh.instanceColor).not.toBeNull();
  });

  it('shades branch, tube and starfish geometries from the base up', () => {
    const { reef } = config;
    const rng = mulberry32(config.environment.seed);
    const group = createReef(rng, config);

    for (const name of ['branch-coral', 'tube-coral', 'starfish']) {
      const mesh = group.getObjectByName(name);
      const color = mesh.geometry.attributes.color;
      expect(color).toBeDefined();
      expect(mesh.material.vertexColors).toBe(true);

      let min = Infinity;
      let max = -Infinity;
      for (let i = 0; i < color.count; i += 1) {
        min = Math.min(min, color.getX(i));
        max = Math.max(max, color.getX(i));
      }
      expect(min).toBeCloseTo(reef.baseShade, 1);
      expect(max).toBeCloseTo(1, 1);
    }
  });

  it('keeps every instance clear of the zone centers and the pieces', () => {
    const rng = mulberry32(config.environment.seed);
    const group = createReef(rng, config);

    const matrix = new THREE.Matrix4();
    const position = new THREE.Vector3();
    const rotation = new THREE.Quaternion();
    const scale = new THREE.Vector3();

    for (const mesh of group.children) {
      for (let i = 0; i < mesh.count; i += 1) {
        mesh.getMatrixAt(i, matrix);
        matrix.decompose(position, rotation, scale);

        for (const zone of config.zones) {
          const distance = Math.hypot(position.x - zone.x, position.z - zone.z);
          expect(distance).toBeGreaterThanOrEqual(config.environment.landmarkClearance);
        }
        for (const piece of config.pieces) {
          const distance = Math.hypot(position.x - piece.position.x, position.z - piece.position.z);
          expect(distance).toBeGreaterThanOrEqual(config.environment.pieceAvoidRadius);
        }
      }
    }
  });
});
