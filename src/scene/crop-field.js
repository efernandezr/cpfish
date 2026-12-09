import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { floorHeight } from '../game/tank.js';
import { mulberry32 } from '../game/scatter.js';

// Same depth as before the move (zone-dressing.js planted stalks GROUND_SINK * 0.5 = 0.1 deep).
const STALK_SINK = 0.1;

// A tapered stalk with a few leaves and a tassel, merged into one geometry so a whole field
// draws as a single InstancedMesh. Its base sits at local y 0, so scaling grows it upward.
function createCornStalkGeometry(crop) {
  const geometries = [];

  const stalk = new THREE.CylinderGeometry(crop.stalkRadius * 0.4, crop.stalkRadius, 1, 6);
  stalk.translate(0, 0.5, 0);
  geometries.push(stalk);

  for (let i = 0; i < crop.leafCount; i += 1) {
    const leaf = new THREE.BoxGeometry(crop.leafLength, 0.03, 0.1);
    leaf.translate(crop.leafLength / 2, 0, 0);
    leaf.rotateZ(-0.4);
    leaf.rotateY((i / crop.leafCount) * Math.PI * 2);
    leaf.translate(0, 0.4 + (i / crop.leafCount) * 0.3, 0);
    geometries.push(leaf);
  }

  const tassel = new THREE.ConeGeometry(crop.stalkRadius * 1.2, crop.tasselHeight, 5);
  tassel.translate(0, 1 + crop.tasselHeight / 2, 0);
  geometries.push(tassel);

  return mergeGeometries(geometries, false);
}

// Plants `spots` with one InstancedMesh of corn at full crop.height, swaying gently and scaled
// by uGrowth in the vertex shader: seedlings until the zone blooms (demo design section 6).
// uTime is driven from environment.js's pausable time, so the sway freezes with the tank;
// uGrowth belongs to the zone's bloom target (bloom-targets.js).
export function createCropField(spots, crop, floor, seed, { uTime, uGrowth }, name = 'crop-field') {
  const geometry = createCornStalkGeometry(crop);
  const material = new THREE.MeshStandardMaterial({ color: crop.color, roughness: 0.85, flatShading: true });
  material.onBeforeCompile = (shader) => {
    shader.uniforms.uTime = uTime;
    shader.uniforms.uGrowth = uGrowth;
    shader.vertexShader = `uniform float uTime;\nuniform float uGrowth;\n${shader.vertexShader}`.replace(
      '#include <begin_vertex>',
      `#include <begin_vertex>
      transformed *= uGrowth;
      #ifdef USE_INSTANCING
        float phase = instanceMatrix[3].x * 0.31 + instanceMatrix[3].z * 0.27;
      #else
        float phase = 0.0;
      #endif
      transformed.x += sin(uTime * ${crop.swaySpeed.toFixed(3)} + phase + position.y * 2.0) * ${crop.swayAmplitude.toFixed(3)} * position.y * uGrowth;`,
    );
  };

  const mesh = new THREE.InstancedMesh(geometry, material, spots.length);
  mesh.name = name;
  mesh.userData.growth = uGrowth;
  const rng = mulberry32(seed);
  const matrix = new THREE.Matrix4();
  const rotation = new THREE.Quaternion();
  const up = new THREE.Vector3(0, 1, 0);
  const scale = new THREE.Vector3(crop.height, crop.height, crop.height);
  const position = new THREE.Vector3();
  spots.forEach((spot, i) => {
    rotation.setFromAxisAngle(up, rng() * Math.PI * 2);
    position.set(spot.x, floorHeight(spot.x, spot.z, floor) - STALK_SINK, spot.z);
    mesh.setMatrixAt(i, matrix.compose(position, rotation, scale));
  });
  mesh.instanceMatrix.needsUpdate = true;
  return mesh;
}
