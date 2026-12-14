import * as THREE from 'three';
import { floorHeight } from '../game/tank.js';

// Up to this many units, a blade can drift sideways from its clump's spot.
const CLUMP_SPREAD = 0.4;

// A tapered ribbon: a plane with its base at y 0 and its tip at y 1, narrowing
// toward the tip and curving in a gentle S so it reads as a blade instead of a
// straight spike, closing to a point instead of a flat cut. A single geometry is
// reused (through InstancedMesh) for every blade, just scaled taller or shorter
// per instance (the curve stays in world units because only y is stretched).
// A color attribute shades the base darker than the tip.
export function createKelpBladeGeometry(kelp) {
  const geometry = new THREE.PlaneGeometry(kelp.width, 1, 1, kelp.segments);
  geometry.translate(0, 0.5, 0);
  const position = geometry.attributes.position;
  const colors = new Float32Array(position.count * 3);
  for (let i = 0; i < position.count; i += 1) {
    const y = position.getY(i);
    const x0 = position.getX(i);
    let width = 1 - kelp.taper * y;
    if (y > 1 - kelp.tipRound) {
      const t = (y - (1 - kelp.tipRound)) / kelp.tipRound;
      width *= Math.sqrt(Math.max(0, 1 - t * t));
    }
    position.setX(i, x0 * width + kelp.curve * Math.sin(Math.PI * kelp.curveTurns * y));

    const shade = kelp.baseShade + (1 - kelp.baseShade) * y;
    colors[i * 3] = shade;
    colors[i * 3 + 1] = shade;
    colors[i * 3 + 2] = shade;
  }
  position.needsUpdate = true;
  geometry.setAttribute('color', new THREE.BufferAttribute(colors, 3));
  geometry.computeVertexNormals();
  return geometry;
}

// The instance slot of blade `index` of `count`: the even blades first, then the odd ones. Low
// detail draws the first half of the slots (Plan 4b spec 7, mesh.count halved), and every clump
// of bladesPerClump blades in a row keeps at least one of its blades there, so the kelp thins
// out evenly instead of losing whole areas.
export function spreadSlot(index, count) {
  return index % 2 === 0 ? index / 2 : Math.ceil(count / 2) + (index - 1) / 2;
}

// Ribbon kelp: bladesPerClump blades per spot, swaying in the vertex shader so
// hundreds of them cost nothing on the CPU. The sway bends from the base
// (multiplied by position.y squared) and freezes when uniforms.uTime stops
// advancing, the same trick the crop field uses.
// `skip(spot)` hides a clump (zero size) without changing any random draw, so the layout of every
// other clump is the same with or without it (the thank-you board's footprint uses this).
export function createKelp(spots, rng, floor, kelp, skip = () => false) {
  const geometry = createKelpBladeGeometry(kelp);
  const material = new THREE.MeshStandardMaterial({ roughness: 0.8, side: THREE.DoubleSide, vertexColors: true });
  const uniforms = { uTime: { value: 0 } };
  material.onBeforeCompile = (shader) => {
    shader.uniforms.uTime = uniforms.uTime;
    shader.vertexShader = `uniform float uTime;\n${shader.vertexShader}`.replace(
      '#include <begin_vertex>',
      `#include <begin_vertex>
      #ifdef USE_INSTANCING
        float phase = instanceMatrix[3].x * 0.37 + instanceMatrix[3].z * 0.23;
      #else
        float phase = 0.0;
      #endif
      float bend = position.y * position.y;
      transformed.x += sin(uTime * 1.3 + phase + position.y * 1.5) * ${kelp.swayX.toFixed(3)} * bend;
      transformed.z += cos(uTime * 1.1 + phase + position.y * 1.2) * ${kelp.swayZ.toFixed(3)} * bend;`,
    );
  };

  const count = spots.length * kelp.bladesPerClump;
  const mesh = new THREE.InstancedMesh(geometry, material, count);
  mesh.name = 'kelp';
  const matrix = new THREE.Matrix4();
  const rotation = new THREE.Quaternion();
  const up = new THREE.Vector3(0, 1, 0);
  const scale = new THREE.Vector3();
  const position = new THREE.Vector3();
  const color = new THREE.Color();

  let i = 0;
  spots.forEach((spot) => {
    const base = floorHeight(spot.x, spot.z, floor) - 0.2;
    for (let b = 0; b < kelp.bladesPerClump; b += 1) {
      const angle = rng() * Math.PI * 2;
      const offset = rng() * CLUMP_SPREAD;
      const height = kelp.minHeight + rng() * (kelp.maxHeight - kelp.minHeight);

      rotation.setFromAxisAngle(up, rng() * Math.PI * 2);
      if (skip(spot)) scale.set(0, 0, 0);
      else scale.set(1, height, 1);
      position.set(spot.x + Math.cos(angle) * offset, base, spot.z + Math.sin(angle) * offset);
      const slot = spreadSlot(i, count);
      mesh.setMatrixAt(slot, matrix.compose(position, rotation, scale));

      color.setHex(kelp.colors[Math.floor(rng() * kelp.colors.length)]);
      mesh.setColorAt(slot, color);
      i += 1;
    }
  });
  mesh.instanceMatrix.needsUpdate = true;
  if (mesh.instanceColor) mesh.instanceColor.needsUpdate = true;

  return { mesh, uniforms };
}
