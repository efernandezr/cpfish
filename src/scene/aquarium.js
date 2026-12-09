import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';

// The tank as a glass aquarium (demo design 7.1): four walls from below the sand up to the
// ceiling, and the water surface seen from below as the ceiling. Both are ShaderMaterial
// gradients with fog, so they cost two draw calls and test in node. Task 3e adds a third
// draw call, a glass frame at the corners and the top edges.

const VERTEX = /* glsl */ `
#include <fog_pars_vertex>
varying vec3 vWorld;
void main() {
  vec4 world = modelMatrix * vec4(position, 1.0);
  vWorld = world.xyz;
  vec4 mvPosition = viewMatrix * world;
  gl_Position = projectionMatrix * mvPosition;
  #include <fog_vertex>
}
`;

// Deep blue at the bottom, lighter toward the top, a faint moving shimmer, a darker seam
// where two walls meet and along the top edge, and light lines from the same crossing waves
// as the sand's caustics (Task 3e), strongest low on the wall and faded with distance.
// The 1.7 and 1.3 factors only shape the shimmer.
const WALL_FRAGMENT = /* glsl */ `
uniform float uTime;
uniform vec3 uBottomColor;
uniform vec3 uTopColor;
uniform vec3 uSeamColor;
uniform vec2 uHalfSize;
uniform float uBottomY;
uniform float uTopY;
uniform float uSeamWidth;
uniform float uSeamStrength;
uniform float uShimmerStrength;
uniform float uShimmerScale;
uniform float uShimmerSpeed;
uniform float uCausticScale;
uniform float uCausticStrength;
uniform float uCausticLineWidth;
uniform vec3 uHighlight;
uniform float uFadeStart;
uniform float uFadeEnd;
varying vec3 vWorld;
#include <fog_pars_fragment>

// Copied from floor-material.js's waves()/caustics() (Task 3e, kept small on purpose):
// the same crossing sine waves read as light lines on the glass instead of the sand.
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
  float h = clamp((vWorld.y - uBottomY) / (uTopY - uBottomY), 0.0, 1.0);
  vec3 color = mix(uBottomColor, uTopColor, smoothstep(0.0, 1.0, h));
  float along = vWorld.x + vWorld.z;
  float shimmer = sin(along * uShimmerScale + uTime * uShimmerSpeed)
    * sin(vWorld.y * uShimmerScale * 1.7 - uTime * uShimmerSpeed * 1.3);
  color += shimmer * uShimmerStrength * h;

  // On any wall one of x or z is constant, so x plus z runs along the wall.
  vec2 p = vec2(vWorld.x + vWorld.z, vWorld.y) * uCausticScale;
  float fade = 1.0 - smoothstep(uFadeStart, uFadeEnd, length(cameraPosition - vWorld));
  float light = caustics(p, uTime) * uCausticStrength * (1.0 - h) * fade;
  color += light * uHighlight;

  // On a wall one of the two terms is 0, the other is the distance to the nearest corner.
  float toCorner = max(uHalfSize.x - abs(vWorld.x), uHalfSize.y - abs(vWorld.z));
  float seam = max(1.0 - smoothstep(0.0, uSeamWidth, toCorner), 1.0 - smoothstep(0.0, uSeamWidth, uTopY - vWorld.y));
  color = mix(color, uSeamColor, seam * uSeamStrength);
  gl_FragColor = vec4(color, 1.0);
  #include <tonemapping_fragment>
  #include <colorspace_fragment>
  #include <fog_fragment>
}
`;

// A bright plane, brightest in the middle, with moving ripple lines (the same crossing-waves
// trick as the sand's caustics).
const SURFACE_FRAGMENT = /* glsl */ `
uniform float uTime;
uniform vec3 uColor;
uniform vec3 uEdgeColor;
uniform vec3 uHighlight;
uniform vec2 uHalfSize;
uniform float uRippleScale;
uniform float uRippleSpeed;
uniform float uRippleStrength;
uniform float uRippleLineWidth;
varying vec3 vWorld;
#include <fog_pars_fragment>
float ripples(vec2 p, float t) {
  return sin(p.x + t) + sin(p.y * 1.3 - t * 0.9) + sin((p.x + p.y) * 0.7 + t * 1.2);
}
void main() {
  vec2 n = vWorld.xz / uHalfSize;
  float center = 1.0 - clamp(length(n) / 1.41421, 0.0, 1.0);
  vec3 color = mix(uEdgeColor, uColor, center);
  vec2 p = vWorld.xz * uRippleScale;
  float a = ripples(p, uTime * uRippleSpeed);
  float b = ripples(p * 1.6 + vec2(4.0, 2.0), uTime * uRippleSpeed * 1.4);
  float lines = 1.0 - smoothstep(0.0, uRippleLineWidth, abs(a + b));
  color += uHighlight * lines * uRippleStrength * (0.4 + 0.6 * center);
  gl_FragColor = vec4(color, 1.0);
  #include <tonemapping_fragment>
  #include <colorspace_fragment>
  #include <fog_fragment>
}
`;

function foggedShader(uniforms, fragmentShader) {
  return new THREE.ShaderMaterial({
    fog: true,
    uniforms: THREE.UniformsUtils.merge([THREE.UniformsLib.fog, uniforms]),
    vertexShader: VERTEX,
    fragmentShader,
  });
}

// Four planes facing inward, merged into one geometry: north (-Z), south (+Z), west (-X), east (+X).
function wallGeometry(tank, aquarium) {
  const height = tank.ceilingY - aquarium.wallBottomY;
  const midY = aquarium.wallBottomY + height / 2;
  const width = tank.halfWidth * 2;
  const depth = tank.halfDepth * 2;
  return mergeGeometries(
    [
      new THREE.PlaneGeometry(width, height).translate(0, midY, -tank.halfDepth),
      new THREE.PlaneGeometry(width, height).rotateY(Math.PI).translate(0, midY, tank.halfDepth),
      new THREE.PlaneGeometry(depth, height).rotateY(Math.PI / 2).translate(-tank.halfWidth, midY, 0),
      new THREE.PlaneGeometry(depth, height).rotateY(-Math.PI / 2).translate(tank.halfWidth, midY, 0),
    ],
    false,
  );
}

// Four vertical posts at the corners plus four bars along the top edges, like a real tank's
// silicone seams. Half of each post sits outside the glass; the inner half (aquarium.frame.thickness
// / 2) is smaller than camera.wallClearance and tank.wallMargin, so neither the camera nor the sub
// can ever enter it and no collider is needed.
function frameGeometry(tank, aquarium) {
  const t = aquarium.frame.thickness;
  const { halfWidth, halfDepth, ceilingY } = tank;
  const { wallBottomY } = aquarium;
  const postHeight = ceilingY - wallBottomY;
  const midY = wallBottomY + postHeight / 2;

  const posts = [];
  for (const signX of [-1, 1]) {
    for (const signZ of [-1, 1]) {
      posts.push(new THREE.BoxGeometry(t, postHeight, t).translate(signX * halfWidth, midY, signZ * halfDepth));
    }
  }
  const bars = [
    new THREE.BoxGeometry(2 * halfWidth + t, t, t).translate(0, ceilingY, -halfDepth),
    new THREE.BoxGeometry(2 * halfWidth + t, t, t).translate(0, ceilingY, halfDepth),
    new THREE.BoxGeometry(t, t, 2 * halfDepth + t).translate(-halfWidth, ceilingY, 0),
    new THREE.BoxGeometry(t, t, 2 * halfDepth + t).translate(halfWidth, ceilingY, 0),
  ];
  return mergeGeometries([...posts, ...bars], false);
}

export function createAquarium(scene, config) {
  const { tank, aquarium, lighting, render } = config;
  const halfSize = new THREE.Vector2(tank.halfWidth, tank.halfDepth);

  const walls = new THREE.Mesh(
    wallGeometry(tank, aquarium),
    foggedShader(
      {
        uTime: { value: 0 },
        uBottomColor: { value: new THREE.Color(aquarium.wallBottomColor) },
        uTopColor: { value: new THREE.Color(aquarium.wallTopColor) },
        uSeamColor: { value: new THREE.Color(aquarium.seamColor) },
        uHalfSize: { value: halfSize },
        uBottomY: { value: aquarium.wallBottomY },
        uTopY: { value: tank.ceilingY },
        uSeamWidth: { value: aquarium.seamWidth },
        uSeamStrength: { value: aquarium.seamStrength },
        uShimmerStrength: { value: aquarium.shimmerStrength },
        uShimmerScale: { value: aquarium.shimmerScale },
        uShimmerSpeed: { value: aquarium.shimmerSpeed },
        uCausticScale: { value: aquarium.wallCausticScale },
        uCausticStrength: { value: aquarium.wallCausticStrength },
        uCausticLineWidth: { value: aquarium.wallCausticLineWidth },
        uHighlight: { value: new THREE.Color(lighting.warmGlow) },
        uFadeStart: { value: render.causticFadeStart },
        uFadeEnd: { value: render.causticFadeEnd },
      },
      WALL_FRAGMENT,
    ),
  );
  walls.name = 'aquarium-walls';

  // rotateX(PI / 2) turns the plane's +Z normal to -Y: it faces down, into the tank.
  const surfaceGeometry = new THREE.PlaneGeometry(tank.halfWidth * 2, tank.halfDepth * 2)
    .rotateX(Math.PI / 2)
    .translate(0, tank.ceilingY, 0);
  const surface = new THREE.Mesh(
    surfaceGeometry,
    foggedShader(
      {
        uTime: { value: 0 },
        uColor: { value: new THREE.Color(aquarium.surfaceColor) },
        uEdgeColor: { value: new THREE.Color(aquarium.surfaceEdgeColor) },
        uHighlight: { value: new THREE.Color(lighting.warmGlow) },
        uHalfSize: { value: halfSize },
        uRippleScale: { value: aquarium.rippleScale },
        uRippleSpeed: { value: aquarium.rippleSpeed },
        uRippleStrength: { value: aquarium.rippleStrength },
        uRippleLineWidth: { value: aquarium.rippleLineWidth },
      },
      SURFACE_FRAGMENT,
    ),
  );
  surface.name = 'aquarium-surface';

  const frame = new THREE.Mesh(
    frameGeometry(tank, aquarium),
    new THREE.MeshStandardMaterial({
      color: aquarium.frame.color,
      roughness: aquarium.frame.roughness,
      metalness: aquarium.frame.metalness,
      fog: true,
    }),
  );
  frame.name = 'aquarium-frame';

  scene.add(walls, surface, frame);
  return {
    walls,
    surface,
    frame,
    update(time) {
      walls.material.uniforms.uTime.value = time;
      surface.material.uniforms.uTime.value = time;
    },
  };
}
