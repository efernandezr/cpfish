import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { config } from '../../shared/config.js';
import { paint } from './part-helpers.js';

// A cartoon fish, built once per school and shared by every fish in it
// (InstancedMesh): a lathed torpedo body with a forked tail fin and two
// small side fins merged into one geometry ("fish-bodies"), plus a
// separate eye cluster ("fish-eyes", two white-and-pupil eyes) that always
// shares the body's per-instance transform. update() writes each fish's
// position and heading into both meshes' matrices every frame.

// Body profile in local units, nose to tail along Z (nose at -Z, per the
// fish-facing convention every model in this game uses). Lathe points run
// along Y; rotateX(PI / 2) below turns that Y into Z, the same trick
// sub-parts.js's latheAlongZ uses, so this list already reads as (radius, z).
const BODY_PROFILE = [
  [0, -0.95],
  [0.15, -0.82],
  [0.3, -0.58],
  [0.38, -0.32],
  [0.38, -0.05],
  [0.32, 0.18],
  [0.21, 0.38],
  [0.1, 0.54],
  [0, 0.66],
];
const BODY_SEGMENTS = 10;

// Where the tail fin and the two side fins attach, in the body's own units.
const TAIL_ATTACH_Z = 0.58;
const SIDE_FIN_Z = -0.16;

// A round LatheGeometry body reads as a balloon; a real fish is flattened
// side to side. Squashing the finished body (lathe plus fins) by this much
// in x, after it is built, gives it that flatter, laterally-compressed
// silhouette without touching the profile's up-down shape.
const BODY_SQUASH_X = 0.55;

const EYE_RADIUS = 0.09;
const EYE = { x: 0.165, y: 0.1, z: -0.58 };

// LatheGeometry is indexed; ExtrudeGeometry (the fins, below) is not.
// mergeGeometries refuses to mix the two, so the lathe body is converted to
// match before it goes into bodyGeometry()'s merge.
function latheBodyGeometry() {
  const points = BODY_PROFILE.map(([r, z]) => new THREE.Vector2(r, z));
  const geometry = new THREE.LatheGeometry(points, BODY_SEGMENTS).toNonIndexed();
  geometry.rotateX(Math.PI / 2);
  return geometry;
}

// A forked tail fin: a vertical fan built in a side view (x along the body
// toward the tail, y up), the same convention sub-parts.js's buildRudder
// uses, then rotated so that view's x becomes world z (toward the tail).
function tailFinGeometry() {
  const shape = new THREE.Shape();
  shape.moveTo(0, 0);
  shape.lineTo(0.34, 0.3);
  shape.lineTo(0.22, 0.04);
  shape.lineTo(0.34, -0.28);
  shape.closePath();
  const geometry = new THREE.ExtrudeGeometry(shape, { depth: 0.03, bevelEnabled: false, curveSegments: 1 });
  geometry.translate(0, 0, -0.015);
  geometry.rotateY(-Math.PI / 2);
  geometry.translate(0, 0, TAIL_ATTACH_Z);
  return geometry;
}

// A small pectoral fin, one per side: built top-down (x outward, y toward
// the tail), the same convention sub-parts.js's buildFins uses, then
// rotated flat so it sits just below the body's midline.
function sideFinGeometry(side) {
  const shape = new THREE.Shape();
  shape.moveTo(side * 0.02, 0);
  shape.lineTo(side * 0.26, 0.09);
  shape.lineTo(side * 0.21, -0.12);
  shape.lineTo(side * 0.02, -0.04);
  shape.closePath();
  const geometry = new THREE.ExtrudeGeometry(shape, { depth: 0.02, bevelEnabled: false, curveSegments: 1 });
  geometry.translate(0, 0, -0.01);
  geometry.rotateX(Math.PI / 2);
  geometry.translate(0, -0.06, SIDE_FIN_Z);
  return geometry;
}

function bodyGeometry() {
  const geometry = mergeGeometries([latheBodyGeometry(), tailFinGeometry(), sideFinGeometry(-1), sideFinGeometry(1)], false);
  geometry.scale(BODY_SQUASH_X, 1, 1);
  return geometry;
}

// Two eyes, each a white sphere with a darker pupil offset toward the nose,
// merged into one geometry so "fish-eyes" needs only one instance per fish,
// matching the body's own instance count.
function eyeClusterGeometry() {
  const geometries = [];
  for (const side of [-1, 1]) {
    const white = paint(new THREE.SphereGeometry(EYE_RADIUS, 8, 6), 0xffffff);
    white.translate(side * EYE.x, EYE.y, EYE.z);
    geometries.push(white);

    const pupil = paint(new THREE.SphereGeometry(EYE_RADIUS * 0.6, 6, 5), 0x1a1a1a);
    pupil.translate(side * (EYE.x + EYE_RADIUS * 0.25), EYE.y, EYE.z - EYE_RADIUS * 0.75);
    geometries.push(pupil);
  }
  return mergeGeometries(geometries, false);
}

const FORWARD = new THREE.Vector3(0, 0, -1);

// Builds one school's fish as two InstancedMesh (fish-bodies, fish-eyes),
// count === schoolConfig.count. Body colors are drawn once per fish from
// schoolConfig.colors with `rng`, the same pattern createKelp() and
// createReef() use for their own per-instance colors.
export function createFishSchoolMesh(schoolConfig, rng) {
  const { count, colors, size } = schoolConfig;
  const { wiggleSpeed, wiggleAmplitude, tailStart } = config.fishAnimation;

  const bodyMaterial = new THREE.MeshStandardMaterial({ roughness: 0.55 });
  const uniforms = { uTime: { value: 0 } };
  bodyMaterial.onBeforeCompile = (shader) => {
    shader.uniforms.uTime = uniforms.uTime;
    shader.vertexShader = `uniform float uTime;\n${shader.vertexShader}`.replace(
      '#include <begin_vertex>',
      `#include <begin_vertex>
      #ifdef USE_INSTANCING
        float phase = instanceMatrix[3].x * 0.6 + instanceMatrix[3].z * 0.4;
      #else
        float phase = 0.0;
      #endif
      float tail = max(0.0, position.z - ${tailStart.toFixed(3)});
      transformed.x += sin(uTime * ${wiggleSpeed.toFixed(3)} + phase) * ${wiggleAmplitude.toFixed(3)} * tail * tail;`,
    );
  };

  const bodies = new THREE.InstancedMesh(bodyGeometry(), bodyMaterial, count);
  bodies.name = 'fish-bodies';

  const eyeMaterial = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.4 });
  const eyes = new THREE.InstancedMesh(eyeClusterGeometry(), eyeMaterial, count);
  eyes.name = 'fish-eyes';

  // Both meshes' own bounding sphere is sized from the single-fish geometry
  // at local origin; it never grows to cover where each instance's own
  // matrix actually swims them. Left on, the renderer culls the whole school
  // the moment that small sphere drifts out of frame, even with fish still
  // on screen (the same fix bubble-trail.js uses for its own moving instances).
  bodies.frustumCulled = false;
  eyes.frustumCulled = false;

  const color = new THREE.Color();
  for (let i = 0; i < count; i += 1) {
    color.setHex(colors[Math.floor(rng() * colors.length)]);
    bodies.setColorAt(i, color);
  }
  if (bodies.instanceColor) bodies.instanceColor.needsUpdate = true;

  const group = new THREE.Group();
  group.name = `school-${schoolConfig.id}`;
  group.add(bodies, eyes);

  const matrix = new THREE.Matrix4();
  const rotation = new THREE.Quaternion();
  const scale = new THREE.Vector3(size, size, size);
  const position = new THREE.Vector3();
  const direction = new THREE.Vector3();

  return {
    group,
    // Low detail (Plan 4b spec 7): draws `factor` of the fish, bodies and eyes together; the school
    // still swims them all, so 'high' shows every fish again at once.
    setDetail(level, factor) {
      const shown = level === 'low' ? Math.ceil(count * factor) : count;
      bodies.count = shown;
      eyes.count = shown;
    },
    update(school, time) {
      uniforms.uTime.value = time;
      school.fish.forEach((fish, i) => {
        position.set(fish.position.x, fish.position.y, fish.position.z);
        direction.set(fish.velocity.x, fish.velocity.y, fish.velocity.z);
        // Below the noise floor, a fish keeps last frame's heading rather
        // than snapping to an undefined direction.
        if (direction.lengthSq() > 1e-8) {
          direction.normalize();
          rotation.setFromUnitVectors(FORWARD, direction);
        }
        matrix.compose(position, rotation, scale);
        bodies.setMatrixAt(i, matrix);
        eyes.setMatrixAt(i, matrix);
      });
      bodies.instanceMatrix.needsUpdate = true;
      eyes.instanceMatrix.needsUpdate = true;
    },
  };
}
