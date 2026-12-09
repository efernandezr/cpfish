import { describe, it, expect } from 'vitest';
import * as THREE from 'three';
import { instanceFence, barnLightMaterials } from '../../src/scene/zone-dressing.js';
import { fencePosts } from '../../src/game/zone-layout.js';
import { config } from '../../shared/config.js';

// Plan 4c Task 4b: only the barn's white trim lights up on bloom; the walls and the roof keep
// their colors (the barn turned cream when every material glowed).
describe('barnLightMaterials', () => {
  const named = (name) => new THREE.MeshStandardMaterial({ name });
  const barnLike = (materials) => {
    const barn = new THREE.Group();
    for (const material of materials) barn.add(new THREE.Mesh(new THREE.BoxGeometry(1, 1, 1), material));
    return barn;
  };

  it('picks the materials named in config.bloom.barnLightMaterials, each once, and nothing else', () => {
    expect(config.bloom.barnLightMaterials).toEqual(['White']);
    const white = named('White');
    const barn = barnLike([named('DarkRed'), white, named('LightRed'), named('RoofBlack'), white]);
    expect(barnLightMaterials(barn, config.bloom.barnLightMaterials)).toEqual([white]);
  });

  it('returns nothing for a barn without a named light material, and reads multi-material meshes', () => {
    expect(barnLightMaterials(barnLike([named('DarkRed'), named('RoofBlack')]), ['White'])).toEqual([]);
    const white = named('White');
    const multi = new THREE.Group();
    multi.add(new THREE.Mesh(new THREE.BoxGeometry(1, 1, 1), [named('DarkRed'), white]));
    expect(barnLightMaterials(multi, ['White'])).toEqual([white]);
  });
});

describe('instanceFence', () => {
  it('builds one InstancedMesh per sub-mesh of the template, one instance per fence post', () => {
    const template = new THREE.Group();
    template.add(new THREE.Mesh(new THREE.BoxGeometry(1, 1, 1), new THREE.MeshStandardMaterial()));
    template.add(new THREE.Mesh(new THREE.BoxGeometry(1, 1, 1), new THREE.MeshStandardMaterial()));

    const posts = fencePosts({ x: 0, z: 0 }, { x: 10, z: 0 }, 2.5);
    const zone = { x: 0, z: 0 };
    const floor = { amplitude: 0, frequency: 0.06 };

    const meshes = instanceFence(template, posts, zone, floor);

    expect(meshes).toHaveLength(2);
    for (const mesh of meshes) {
      expect(mesh).toBeInstanceOf(THREE.InstancedMesh);
      expect(mesh.count).toBe(posts.length);
    }
  });

  it('builds a single InstancedMesh for a single-mesh template, matching fence.glb', () => {
    const template = new THREE.Group();
    template.add(new THREE.Mesh(new THREE.BoxGeometry(1, 1, 1), new THREE.MeshStandardMaterial()));

    const posts = fencePosts({ x: -10, z: 8 }, { x: 9, z: 10 }, 2.2);
    const zone = { x: -34, z: -28 };
    const floor = { amplitude: 1.2, frequency: 0.06 };

    const meshes = instanceFence(template, posts, zone, floor);

    expect(meshes).toHaveLength(1);
    expect(meshes[0].count).toBe(posts.length);
  });
});
