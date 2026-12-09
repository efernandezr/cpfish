import * as THREE from 'three';

const VERTEX = /* glsl */ `
#include <fog_pars_vertex>
varying vec3 vWorldPosition;
varying vec3 vWorldNormal;

void main() {
  vec4 worldPosition = modelMatrix * vec4(position, 1.0);
  vWorldPosition = worldPosition.xyz;
  vWorldNormal = normalize(mat3(modelMatrix) * normal);
  vec4 mvPosition = viewMatrix * worldPosition;
  gl_Position = projectionMatrix * mvPosition;
  #include <fog_vertex>
}
`;

const FRAGMENT = /* glsl */ `
uniform float uTime;
uniform vec3 uSand;
uniform vec3 uSandDark;
uniform vec3 uLightColor;
uniform vec3 uLightDir;
uniform float uPatchStrength;
uniform float uGrainScale;
uniform float uGrainStrength;
uniform float uCausticScale;
uniform float uCausticStrength;
uniform float uCausticLineWidth;
uniform float uCausticFadeStart;
uniform float uCausticFadeEnd;
varying vec3 vWorldPosition;
varying vec3 vWorldNormal;
#include <fog_pars_fragment>

// A sum of travelling sine waves. Where two such sums cancel out, thin bright
// lines appear, which reads as sunlight breaking on the sand.
float waves(vec2 p, float t) {
  return sin(p.x + t)
    + sin(p.y * 1.3 - t * 0.8)
    + sin((p.x + p.y) * 0.7 + t * 1.1)
    + sin((p.x * 0.6 - p.y * 0.9) + t * 0.7);
}

float caustics(vec2 uv, float t) {
  float a = waves(uv, t);
  float b = waves(uv * 1.7 + vec2(3.1, 1.7), t * 1.3);
  return 1.0 - smoothstep(0.0, uCausticLineWidth, abs(a + b));
}

void main() {
  float x = vWorldPosition.x;
  float z = vWorldPosition.z;
  float patches = 1.0 - uPatchStrength + uPatchStrength * sin(x * 0.3) * sin(z * 0.27);
  float grain = sin(x * uGrainScale + z * 0.6 * uGrainScale) * sin(z * 0.9 * uGrainScale - x * 0.4 * uGrainScale);
  vec3 base = mix(uSandDark, uSand, clamp(patches + grain * uGrainStrength, 0.0, 1.0));
  float diffuse = 0.55 + 0.45 * max(dot(normalize(vWorldNormal), normalize(uLightDir)), 0.0);
  // Fade the lines with distance so they do not shimmer far away.
  float fade = 1.0 - smoothstep(uCausticFadeStart, uCausticFadeEnd, length(cameraPosition - vWorldPosition));
  float light = caustics(vWorldPosition.xz * uCausticScale, uTime) * uCausticStrength * fade;
  gl_FragColor = vec4(base * diffuse * uLightColor + light * uLightColor, 1.0);
  #include <tonemapping_fragment>
  #include <colorspace_fragment>
  #include <fog_fragment>
}
`;

// Sand with moving caustics. A shader instead of extra lights keeps it cheap on laptop graphics.
export function createFloorMaterial(render, lightPosition, warmGlow) {
  return new THREE.ShaderMaterial({
    fog: true,
    uniforms: THREE.UniformsUtils.merge([
      THREE.UniformsLib.fog,
      {
        uTime: { value: 0 },
        uSand: { value: new THREE.Color(render.sand.light) },
        uSandDark: { value: new THREE.Color(render.sand.dark) },
        uLightColor: { value: new THREE.Color(warmGlow) },
        uLightDir: { value: lightPosition.clone().normalize() },
        uPatchStrength: { value: render.sand.patchStrength },
        uGrainScale: { value: render.sand.grainScale },
        uGrainStrength: { value: render.sand.grainStrength },
        uCausticScale: { value: render.causticScale },
        uCausticStrength: { value: render.causticStrength },
        uCausticLineWidth: { value: render.causticLineWidth },
        uCausticFadeStart: { value: render.causticFadeStart },
        uCausticFadeEnd: { value: render.causticFadeEnd },
      },
    ]),
    vertexShader: VERTEX,
    fragmentShader: FRAGMENT,
  });
}
