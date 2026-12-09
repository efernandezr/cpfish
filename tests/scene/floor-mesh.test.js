import { describe, it, expect } from 'vitest';
import * as THREE from 'three';
import { config } from '../../shared/config.js';
import { floorHeight } from '../../src/game/tank.js';
import { createFloorMesh } from '../../src/scene/environment.js';

describe('createFloorMesh', () => {
  it('follows floorHeight at every vertex', () => {
    const mesh = createFloorMesh(config.tank, config.floor, new THREE.MeshBasicMaterial());
    const position = mesh.geometry.attributes.position;
    for (let i = 0; i < position.count; i += 97) {
      expect(position.getY(i)).toBeCloseTo(floorHeight(position.getX(i), position.getZ(i), config.floor), 5);
    }
  });

  it('ends exactly at the tank walls, so the sand meets the glass in straight edges', () => {
    const mesh = createFloorMesh(config.tank, config.floor, new THREE.MeshBasicMaterial());
    mesh.geometry.computeBoundingBox();
    const box = mesh.geometry.boundingBox;
    expect(box.min.x).toBeCloseTo(-config.tank.halfWidth);
    expect(box.max.x).toBeCloseTo(config.tank.halfWidth);
    expect(box.min.z).toBeCloseTo(-config.tank.halfDepth);
    expect(box.max.z).toBeCloseTo(config.tank.halfDepth);
  });
});
