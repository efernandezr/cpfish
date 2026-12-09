import * as THREE from 'three';

// Slow drifting specks in open water: one Points cloud whose fall and sway run
// entirely in the vertex shader from a single uTime, the same trick the kelp
// and the crop field use for their sway. It freezes with the tank and costs
// nothing per frame on the CPU.
export function createMarineSnow(tank, snow, rng) {
  const { halfWidth, halfDepth, ceilingY } = tank;
  const positions = new Float32Array(snow.count * 3);
  const phases = new Float32Array(snow.count);
  for (let i = 0; i < snow.count; i += 1) {
    positions[i * 3] = (rng() * 2 - 1) * halfWidth;
    positions[i * 3 + 1] = rng() * ceilingY;
    positions[i * 3 + 2] = (rng() * 2 - 1) * halfDepth;
    phases[i] = rng() * Math.PI * 2;
  }

  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute('position', new THREE.BufferAttribute(positions, 3));
  geometry.setAttribute('aPhase', new THREE.BufferAttribute(phases, 1));

  const uniforms = { uTime: { value: 0 } };
  const material = new THREE.PointsMaterial({
    size: snow.size,
    color: snow.color,
    transparent: true,
    opacity: snow.opacity,
    depthWrite: false,
    sizeAttenuation: true,
    fog: true,
  });
  material.onBeforeCompile = (shader) => {
    shader.uniforms.uTime = uniforms.uTime;
    shader.vertexShader = `uniform float uTime;\nattribute float aPhase;\n${shader.vertexShader}`.replace(
      '#include <begin_vertex>',
      `#include <begin_vertex>
      transformed.y = mod(position.y - uTime * ${snow.fallSpeed.toFixed(3)}, ${ceilingY.toFixed(3)});
      transformed.x += sin(uTime * ${snow.swaySpeed.toFixed(3)} + aPhase) * ${snow.sway.toFixed(3)};
      transformed.z += cos(uTime * ${snow.swaySpeed.toFixed(3)} * 0.8 + aPhase) * ${snow.sway.toFixed(3)};`,
    );
  };

  const points = new THREE.Points(geometry, material);
  points.name = 'marine-snow';
  // The bounding sphere from the start positions already covers the box; the flag
  // just makes it explicit, as the fish do (src/scene/fish-models.js).
  points.frustumCulled = false;

  return {
    points,
    uniforms,
    update(time) {
      uniforms.uTime.value = time;
    },
  };
}
