import * as THREE from 'three';
import { mulberry32 } from '../game/scatter.js';

// A light shaft: two vertical planes crossed at a right angle, built as one
// geometry so the pair moves and fades together. UV.x runs across a plane's
// width (0 at each outer edge, 1 at the shared center), UV.y runs from the
// base (0) to the top (1).
function createShaftGeometry(width, height) {
  const half = width / 2;
  const positions = new Float32Array([
    -half, 0, 0, half, 0, 0, half, height, 0, -half, height, 0,
    0, 0, -half, 0, 0, half, 0, height, half, 0, height, -half,
  ]);
  const uvs = new Float32Array([0, 0, 1, 0, 1, 1, 0, 1, 0, 0, 1, 0, 1, 1, 0, 1]);
  const indices = [0, 1, 2, 0, 2, 3, 4, 5, 6, 4, 6, 7];
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute('position', new THREE.BufferAttribute(positions, 3));
  geometry.setAttribute('uv', new THREE.BufferAttribute(uvs, 2));
  geometry.setIndex(indices);
  return geometry;
}

const SHAFT_VERTEX = /* glsl */ `
varying vec2 vUv;
void main() {
  vUv = uv;
  gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
}
`;

const SHAFT_FRAGMENT = /* glsl */ `
uniform vec3 uColor;
uniform float uOpacity;
uniform float uPulse;
varying vec2 vUv;
void main() {
  float edge = 1.0 - pow(abs(vUv.x * 2.0 - 1.0), 2.0);
  float bottom = smoothstep(0.0, 0.25, vUv.y);
  float alpha = uOpacity * uPulse * edge * bottom;
  gl_FragColor = vec4(uColor, alpha);
  #include <tonemapping_fragment>
  #include <colorspace_fragment>
}
`;

// The tank's light shafts: a handful of faint crossed planes coming down from the water
// surface. The aquarium (src/scene/aquarium.js) closes the tank with its walls and the
// surface ceiling, so no backdrop is needed here. ShaderMaterial gradients instead of
// textures keep this cheap on laptop graphics and testable in node.
export function createWater(scene, config) {
  const { tank, water, environment, lighting } = config;

  const shafts = [];
  if (water.shaftsEnabled) {
    const rng = mulberry32(environment.seed + 7);
    const height = tank.ceilingY;
    for (let i = 0; i < water.shafts; i += 1) {
      const width = 3 + rng() * 3;
      const geometry = createShaftGeometry(width, height);
      const material = new THREE.ShaderMaterial({
        transparent: true,
        depthWrite: false,
        side: THREE.DoubleSide,
        fog: false,
        blending: THREE.AdditiveBlending,
        uniforms: {
          uColor: { value: new THREE.Color(lighting.warmGlow) },
          uOpacity: { value: water.shaftOpacity },
          uPulse: { value: 1 },
        },
        vertexShader: SHAFT_VERTEX,
        fragmentShader: SHAFT_FRAGMENT,
      });
      const shaft = new THREE.Mesh(geometry, material);
      shaft.name = 'light-shaft';
      shaft.position.set(
        (rng() * 2 - 1) * (tank.halfWidth - tank.wallMargin),
        0,
        (rng() * 2 - 1) * (tank.halfDepth - tank.wallMargin),
      );
      const baseYaw = rng() * Math.PI;
      shaft.rotation.y = baseYaw;
      shaft.userData = {
        baseYaw,
        phase: rng() * Math.PI * 2,
        swaySpeed: 0.15 + rng() * 0.15,
        pulseSpeed: 0.3 + rng() * 0.3,
      };
      scene.add(shaft);
      shafts.push(shaft);
    }
  }

  return {
    shafts,
    update(time) {
      for (const shaft of shafts) {
        const { baseYaw, phase, swaySpeed, pulseSpeed } = shaft.userData;
        shaft.rotation.y = baseYaw + Math.sin(time * swaySpeed + phase) * 0.05;
        shaft.material.uniforms.uPulse.value = 0.75 + 0.25 * Math.sin(time * pulseSpeed + phase * 1.3);
      }
    },
  };
}
