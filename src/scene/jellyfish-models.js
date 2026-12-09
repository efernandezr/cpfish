import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { jellyPoses } from '../game/jelly-drift.js';

// The jellyfish (Plan 4b spec 5): one InstancedMesh for all of them (src/game/jelly-drift.js moves
// them), so the group costs 1 draw call. A jellyfish is a bell with a skirt of eight tentacle
// strips, in Energy Pink core light with a translucent additive glow (transparent, no depth write,
// drawn after the water's shafts). The bell breathes in the vertex shader (its width swells with
// sin(uTime * pulseSpeed + the instance's phase), its height the other way) and the tentacles wave
// more toward their tips. Built one unit across (secondary shape numbers live here, ruling P10)
// and drawn jellyfish.size across. update(time) takes the tank's time, so they hold still whenever
// the tank does. Soft: no collider.

const TENTACLES = 8;

function jellyGeometry(jellyfish) {
  const bell = new THREE.SphereGeometry(0.5, 20, 10, 0, Math.PI * 2, 0, Math.PI * 0.58);
  bell.scale(1, 0.72, 1);
  const parts = [bell];
  const length = jellyfish.tentacleLength / jellyfish.size;
  for (let i = 0; i < TENTACLES; i += 1) {
    const angle = (2 * Math.PI * i) / TENTACLES;
    const strip = new THREE.PlaneGeometry(0.07, length, 1, 8);
    strip.translate(0, -length / 2, 0);
    strip.rotateY(-angle);
    strip.translate(0.3 * Math.cos(angle), 0, 0.3 * Math.sin(angle));
    parts.push(strip);
  }
  return mergeGeometries(parts, false);
}

export function createJellyfishModels(jellyfish) {
  const geometry = jellyGeometry(jellyfish);
  const material = new THREE.MeshBasicMaterial({
    color: jellyfish.color,
    transparent: true,
    opacity: jellyfish.opacity,
    blending: THREE.AdditiveBlending,
    depthWrite: false,
    side: THREE.DoubleSide,
  });
  const uniforms = { uTime: { value: 0 } };
  material.onBeforeCompile = (shader) => {
    shader.uniforms.uTime = uniforms.uTime;
    shader.vertexShader = `uniform float uTime;\nattribute float aPhase;\n${shader.vertexShader}`.replace(
      '#include <begin_vertex>',
      `#include <begin_vertex>
      float breath = sin(uTime * ${jellyfish.pulseSpeed.toFixed(3)} + aPhase);
      if (position.y >= 0.0) {
        transformed.xz *= 1.0 + ${jellyfish.pulseAmount.toFixed(3)} * breath;
        transformed.y *= 1.0 - ${jellyfish.pulseAmount.toFixed(3)} * breath;
      } else {
        float wave = -position.y;
        transformed.x += sin(uTime * 1.7 + aPhase + position.y * 6.0) * 0.06 * wave;
        transformed.z += cos(uTime * 1.3 + aPhase + position.y * 5.0) * 0.06 * wave;
      }`,
    );
  };
  material.customProgramCacheKey = () => 'jellyfish-pulse';

  const mesh = new THREE.InstancedMesh(geometry, material, jellyfish.count);
  mesh.name = 'jellyfish';
  mesh.frustumCulled = false;
  // After the light shafts (renderOrder 0), so the glow adds over them.
  mesh.renderOrder = 2;
  const phases = new Float32Array(jellyfish.phases.slice(0, jellyfish.count));
  geometry.setAttribute('aPhase', new THREE.InstancedBufferAttribute(phases, 1));

  const matrix = new THREE.Matrix4();
  const still = new THREE.Quaternion();
  const size = new THREE.Vector3().setScalar(jellyfish.size);
  const place = new THREE.Vector3();

  function update(time) {
    jellyPoses(time, jellyfish).forEach(({ position }, i) => {
      place.set(position.x, position.y, position.z);
      mesh.setMatrixAt(i, matrix.compose(place, still, size));
    });
    mesh.instanceMatrix.needsUpdate = true;
    uniforms.uTime.value = time;
  }
  update(0);

  return { mesh, update, uniforms };
}
