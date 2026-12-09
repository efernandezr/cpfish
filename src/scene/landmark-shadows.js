import * as THREE from 'three';
import { floorHeight } from '../game/tank.js';
import { makeRadialTexture } from './textures.js';

// One flat blob shadow per zone, grounding its landmark (grey box today, a real model once
// Tasks 10 to 13 land) the same way the sub's own shadow grounds it. A single InstancedMesh,
// one instance per zone, each scaled and placed from config.environment.landmarkShadow.
export function createLandmarkShadows(zones, shadow, floor, { doc } = {}) {
  const geometry = new THREE.PlaneGeometry(1, 1);
  geometry.rotateX(-Math.PI / 2);
  const material = new THREE.MeshBasicMaterial({
    transparent: true,
    opacity: shadow.opacity,
    depthWrite: false,
    map: doc ? makeRadialTexture(doc, shadow.innerColor, shadow.outerColor) : null,
  });
  const mesh = new THREE.InstancedMesh(geometry, material, zones.length);
  mesh.name = 'landmark-shadows';

  const matrix = new THREE.Matrix4();
  const position = new THREE.Vector3();
  const rotation = new THREE.Quaternion();
  const scale = new THREE.Vector3();

  zones.forEach((zone, i) => {
    const footprint = shadow.footprints[zone.landmark];
    if (!footprint) throw new Error(`Unknown landmark: ${zone.landmark}`);

    const x = zone.x + footprint.x;
    const z = zone.z + footprint.z;
    const y = floorHeight(x, z, floor) + shadow.lift;
    position.set(x, y, z);
    scale.set(footprint.width, 1, footprint.depth);
    mesh.setMatrixAt(i, matrix.compose(position, rotation, scale));
  });
  mesh.instanceMatrix.needsUpdate = true;

  return mesh;
}
