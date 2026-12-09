import { describe, it, expect } from 'vitest';
import * as THREE from 'three';
import { config } from '../../shared/config.js';
import { floorHeight } from '../../src/game/tank.js';
import { createLandmarkShadows } from '../../src/scene/landmark-shadows.js';

const { zones, environment, floor } = config;
const { landmarkShadow } = environment;

describe('createLandmarkShadows', () => {
  it('places one shadow instance per zone at the footprint offset and floor height plus lift', () => {
    const mesh = createLandmarkShadows(zones, landmarkShadow, floor);
    expect(mesh.name).toBe('landmark-shadows');
    expect(mesh.count).toBe(zones.length);
    expect(mesh.material.map).toBeNull();

    const matrix = new THREE.Matrix4();
    const position = new THREE.Vector3();
    const rotation = new THREE.Quaternion();
    const scale = new THREE.Vector3();

    zones.forEach((zone, i) => {
      mesh.getMatrixAt(i, matrix);
      matrix.decompose(position, rotation, scale);
      const footprint = landmarkShadow.footprints[zone.landmark];
      const expectedX = zone.x + footprint.x;
      const expectedZ = zone.z + footprint.z;
      const expectedY = floorHeight(expectedX, expectedZ, floor) + landmarkShadow.lift;

      expect(Math.abs(position.x - expectedX)).toBeLessThan(0.1);
      expect(Math.abs(position.z - expectedZ)).toBeLessThan(0.1);
      expect(Math.abs(position.y - expectedY)).toBeLessThan(0.1);
      expect(scale.x).toBeCloseTo(footprint.width);
      expect(scale.z).toBeCloseTo(footprint.depth);
    });
  });

  it('throws with the landmark name when a zone has no footprint', () => {
    const badZones = [{ id: 99, landmark: 'mystery-shed', x: 0, z: 0 }];
    expect(() => createLandmarkShadows(badZones, landmarkShadow, floor)).toThrow(/mystery-shed/);
  });
});
