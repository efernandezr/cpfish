import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';

// Merges every plain Mesh under `root` that shares a material into one Mesh, baked into root's
// own frame, so a landmark built from many named parts costs one draw call per material (demo
// design section 9). Sprites, InstancedMeshes and moving parts (userData.moving, animated after
// the merge by the landmark's activate hook) are carried over as clones with their names, and
// root's userData (lightMaterials, growth) is copied. `root` itself is left as it was.
export function mergeByMaterial(root, name) {
  root.updateMatrixWorld(true);
  const toRoot = root.matrixWorld.clone().invert();
  const batches = new Map();
  const extras = [];
  root.traverse((object) => {
    if (object === root) return;
    const relative = new THREE.Matrix4().multiplyMatrices(toRoot, object.matrixWorld);
    if (object.isSprite || object.isInstancedMesh || object.userData.moving) {
      const copy = object.clone(false);
      relative.decompose(copy.position, copy.quaternion, copy.scale);
      extras.push(copy);
    } else if (object.isMesh) {
      const geometry = object.geometry.index ? object.geometry.toNonIndexed() : object.geometry.clone();
      geometry.applyMatrix4(relative);
      if (!batches.has(object.material)) batches.set(object.material, []);
      batches.get(object.material).push(geometry);
    }
  });

  const merged = new THREE.Group();
  merged.name = name;
  merged.userData = { ...root.userData };
  let index = 0;
  for (const [material, geometries] of batches) {
    // mergeGeometries needs the same attributes on every geometry: keep only the shared ones.
    const shared = ['position', 'normal', 'uv', 'color'].filter((key) => geometries.every((geometry) => geometry.attributes[key]));
    for (const geometry of geometries) {
      for (const key of Object.keys(geometry.attributes)) if (!shared.includes(key)) geometry.deleteAttribute(key);
    }
    const mesh = new THREE.Mesh(mergeGeometries(geometries, false), material);
    mesh.name = `${name}:${material.name || index}`;
    merged.add(mesh);
    index += 1;
  }
  if (extras.length > 0) merged.add(...extras);
  return merged;
}
