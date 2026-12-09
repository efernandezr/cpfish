import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { paint } from './part-helpers.js';

// Three cartoon crop pests with an alien twist (spec 5.1): locust, aphid and weed blob, drawn
// like the fish (src/scene/fish-models.js) as one InstancedMesh per kind plus one for its eyes.
// Local frame for every part below: nose toward -Z, up +Y, centered on the origin.

// --- small geometry helpers, all working in that local frame -------------------------------

function box(w, h, d) {
  return new THREE.BoxGeometry(w, h, d);
}

function ball(radius, widthSegments = 10, heightSegments = 8) {
  return new THREE.SphereGeometry(radius, widthSegments, heightSegments);
}

function spike(radius, height, segments = 8) {
  return new THREE.ConeGeometry(radius, height, segments);
}

// A round rod from a to b, the same shape sub-parts.js's rod() builds, but returning a bare
// geometry (many parts share one flat-colored material once merged) instead of a Mesh.
function rod(a, b, radius, segments = 6) {
  const from = new THREE.Vector3(a.x, a.y, a.z);
  const to = new THREE.Vector3(b.x, b.y, b.z);
  const length = from.distanceTo(to);
  const geometry = new THREE.CylinderGeometry(radius, radius, length, segments);
  const direction = to.clone().sub(from).normalize();
  const quaternion = new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 1, 0), direction);
  const midpoint = from.clone().add(to).multiplyScalar(0.5);
  geometry.applyMatrix4(new THREE.Matrix4().compose(midpoint, quaternion, new THREE.Vector3(1, 1, 1)));
  return geometry;
}

// Rotates and moves a geometry built at the origin into its place in the merged body.
function place(geometry, position = {}, rotation = {}, scale = {}) {
  const { x: px = 0, y: py = 0, z: pz = 0 } = position;
  const { x: rx = 0, y: ry = 0, z: rz = 0 } = rotation;
  const { x: sx = 1, y: sy = 1, z: sz = 1 } = scale;
  const quaternion = new THREE.Quaternion().setFromEuler(new THREE.Euler(rx, ry, rz));
  geometry.applyMatrix4(new THREE.Matrix4().compose(new THREE.Vector3(px, py, pz), quaternion, new THREE.Vector3(sx, sy, sz)));
  return geometry;
}

// Lathe points run (radius, z); rotateX(PI / 2) turns that z straight into world Z, the same
// trick fish-models.js and sub-parts.js use for their own lathed bodies.
function latheAlongZ(profile, segments) {
  const geometry = new THREE.LatheGeometry(profile.map(([r, z]) => new THREE.Vector2(r, z)), segments);
  geometry.rotateX(Math.PI / 2);
  return geometry;
}

function mergeParts(parts) {
  return mergeGeometries(parts, false);
}

// mergeGeometries refuses to mix indexed and non-indexed geometries (the same rule
// fish-models.js's bodyGeometry() works around for its own lathe plus fins). The weed blob's
// pushed-out IcosahedronGeometry comes out non-indexed, so its spikes and stalks match it here.
function toNonIndexed(geometry) {
  return geometry.index ? geometry.toNonIndexed() : geometry;
}

function eyeBall(radius, position, colorHex) {
  return paint(place(ball(radius, 10, 8), position), colorHex);
}

// --- locust ---------------------------------------------------------------------------------

const LOCUST_HEAD = { z: -0.45, radius: 0.15 };
const LOCUST_ABDOMEN_PROFILE = [
  [0, -0.3],
  [0.09, -0.22],
  [0.16, -0.05],
  [0.16, 0.25],
  [0.09, 0.42],
  [0, 0.5],
];
const LOCUST_ANTENNA_BASE = (side) => ({ x: side * 0.05, y: 0.13, z: -0.5 });
// A unit direction (forward and up), so the base plus length gives the tip directly.
const LOCUST_ANTENNA_DIR = { x: 0, y: 0.9, z: -0.436 };
const LOCUST_ANTENNA_LENGTH = 0.35;
const LOCUST_EYE = { x: 0.1, y: 0.08, z: -0.52, radius: 0.07 };

function locustAntennaTip(side) {
  const base = LOCUST_ANTENNA_BASE(side);
  return {
    x: base.x,
    y: base.y + LOCUST_ANTENNA_DIR.y * LOCUST_ANTENNA_LENGTH,
    z: base.z + LOCUST_ANTENNA_DIR.z * LOCUST_ANTENNA_LENGTH,
  };
}

function buildLocustBody(colors) {
  const parts = [paint(latheAlongZ(LOCUST_ABDOMEN_PROFILE, 8), colors.locust), paint(place(ball(LOCUST_HEAD.radius, 10, 8), { z: LOCUST_HEAD.z }), colors.locust)];

  for (const side of [-1, 1]) {
    // A thigh angled up and back, a shin angled back down to the tail.
    parts.push(paint(place(box(0.06, 0.06, 0.42), { x: side * 0.13, y: 0.05, z: 0.2 }, { x: -0.8 }), colors.locust));
    parts.push(paint(place(box(0.05, 0.05, 0.3), { x: side * 0.15, y: -0.05, z: 0.42 }, { x: 0.9 }), colors.locust));
    // A wing on the back, splayed about 12 degrees.
    parts.push(paint(place(box(0.18, 0.02, 0.55), { x: side * 0.09, y: 0.13, z: 0.1 }, { z: side * ((12 * Math.PI) / 180) }), colors.locustWing));
    parts.push(paint(rod(LOCUST_ANTENNA_BASE(side), locustAntennaTip(side), 0.012), colors.antenna));
  }

  return mergeParts(parts);
}

function buildLocustEyes(colors) {
  const parts = [];
  for (const side of [-1, 1]) {
    parts.push(eyeBall(LOCUST_EYE.radius, { x: side * LOCUST_EYE.x, y: LOCUST_EYE.y, z: LOCUST_EYE.z }, colors.eye));
    parts.push(eyeBall(0.05, locustAntennaTip(side), colors.eye));
  }
  return mergeParts(parts);
}

// --- aphid ----------------------------------------------------------------------------------

const APHID_BODY = { z: 0.05, radius: 0.36, scale: { x: 1, y: 0.8, z: 1.25 } };
const APHID_HEAD = { z: -0.48, radius: 0.16 };
const APHID_LEG_Z = [-0.15, 0.05, 0.25];
const APHID_ANTENNA_BASE = (side) => ({ x: side * 0.06, y: 0.06, z: -0.6 });
const APHID_ANTENNA_DIR = { x: 0, y: 0.3, z: 0.95 };
const APHID_ANTENNA_LENGTH = 0.4;
const APHID_EYE = { x: 0.11, y: 0.07, z: -0.55, radius: 0.07 };

function aphidAntennaTip(side) {
  const base = APHID_ANTENNA_BASE(side);
  return {
    x: base.x,
    y: base.y + APHID_ANTENNA_DIR.y * APHID_ANTENNA_LENGTH,
    z: base.z + APHID_ANTENNA_DIR.z * APHID_ANTENNA_LENGTH,
  };
}

function buildAphidBody(colors) {
  const parts = [
    paint(place(ball(APHID_BODY.radius, 12, 10), { z: APHID_BODY.z }, {}, APHID_BODY.scale), colors.aphid),
    paint(place(ball(APHID_HEAD.radius, 10, 8), { z: APHID_HEAD.z }), colors.aphid),
  ];

  for (const side of [-1, 1]) {
    for (const z of APHID_LEG_Z) {
      const base = { x: side * 0.32, y: 0, z };
      const tip = { x: side * 0.53, y: -0.21, z };
      parts.push(paint(rod(base, tip, 0.025), colors.aphid));
    }
    // A cornicle on the rear top, and a swept-back antenna.
    parts.push(paint(place(spike(0.04, 0.18, 8), { x: side * 0.1, y: 0.29, z: 0.28 }), colors.aphid));
    parts.push(paint(rod(APHID_ANTENNA_BASE(side), aphidAntennaTip(side), 0.014), colors.antenna));
  }

  return mergeParts(parts);
}

function buildAphidEyes(colors) {
  const parts = [];
  for (const side of [-1, 1]) {
    parts.push(eyeBall(APHID_EYE.radius, { x: side * APHID_EYE.x, y: APHID_EYE.y, z: APHID_EYE.z }, colors.eye));
    parts.push(eyeBall(0.05, aphidAntennaTip(side), colors.eye));
  }
  return mergeParts(parts);
}

// --- weed -----------------------------------------------------------------------------------

const WEED_BLOB_RADIUS = 0.4;
const WEED_LEAF_COUNT = 5;
const WEED_LEAF = { attachRadius: 0.22, tiltX: 0.9, radius: 0.08, height: 0.4 };
const WEED_STALK = { attachRadius: 0.18, y: 0.34, length: 0.25 };
const WEED_EYE_RADIUS = 0.09;

// A lumpy blob: an icosahedron with each vertex pushed out along its own direction by a
// wobbling factor, so the sphere reads as an alien weed pod instead of a ball.
function weedBlobGeometry() {
  const geometry = new THREE.IcosahedronGeometry(WEED_BLOB_RADIUS, 2);
  const position = geometry.attributes.position;
  const vertex = new THREE.Vector3();
  for (let i = 0; i < position.count; i += 1) {
    vertex.fromBufferAttribute(position, i);
    const factor = 1 + 0.15 * Math.sin(7 * vertex.x) * Math.cos(5 * vertex.y) * Math.sin(6 * vertex.z);
    vertex.multiplyScalar(factor);
    position.setXYZ(i, vertex.x, vertex.y, vertex.z);
  }
  geometry.computeVertexNormals();
  return geometry;
}

function weedStalkBase(side) {
  return { x: side * WEED_STALK.attachRadius, y: WEED_STALK.y, z: 0 };
}

function weedStalkTip(side) {
  const base = weedStalkBase(side);
  return { x: base.x, y: base.y + WEED_STALK.length, z: base.z };
}

function buildWeedBody(colors) {
  const parts = [paint(weedBlobGeometry(), colors.weed)];

  for (let i = 0; i < WEED_LEAF_COUNT; i += 1) {
    const azimuth = (i / WEED_LEAF_COUNT) * Math.PI * 2;
    const attach = { x: Math.sin(azimuth) * WEED_LEAF.attachRadius, y: 0, z: Math.cos(azimuth) * WEED_LEAF.attachRadius };
    parts.push(paint(toNonIndexed(place(spike(WEED_LEAF.radius, WEED_LEAF.height, 8), attach, { x: WEED_LEAF.tiltX, y: azimuth })), colors.weedLeaf));
  }

  for (const side of [-1, 1]) {
    parts.push(paint(toNonIndexed(rod(weedStalkBase(side), weedStalkTip(side), 0.03)), colors.weedLeaf));
  }

  return mergeParts(parts);
}

function buildWeedEyes(colors) {
  const parts = [];
  for (const side of [-1, 1]) {
    parts.push(eyeBall(WEED_EYE_RADIUS, weedStalkTip(side), colors.eye));
  }
  return mergeParts(parts);
}

// --- assembly ---------------------------------------------------------------------------------

const BUILDERS = {
  locust: { body: buildLocustBody, eyes: buildLocustEyes },
  aphid: { body: buildAphidBody, eyes: buildAphidEyes },
  weed: { body: buildWeedBody, eyes: buildWeedEyes },
};

// Per-instance fade: an aFade InstancedBufferAttribute multiplied into the material's alpha,
// the same onBeforeCompile patch bubble-trail.js uses for its own fading instances.
function patchFade(material) {
  material.onBeforeCompile = (shader) => {
    shader.vertexShader = `attribute float aFade;\nvarying float vFade;\n${shader.vertexShader}`.replace(
      '#include <begin_vertex>',
      '#include <begin_vertex>\nvFade = aFade;',
    );
    shader.fragmentShader = `varying float vFade;\n${shader.fragmentShader}`.replace(
      '#include <color_fragment>',
      '#include <color_fragment>\ndiffuseColor.a *= vFade;',
    );
  };
  return material;
}

function createFadeInstancedMesh(geometry, material, capacity, name) {
  const fade = new THREE.InstancedBufferAttribute(new Float32Array(capacity), 1);
  fade.setUsage(THREE.DynamicDrawUsage);
  geometry.setAttribute('aFade', fade);
  const mesh = new THREE.InstancedMesh(geometry, material, capacity);
  mesh.name = name;
  mesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
  // Pests roam; the bounding sphere sized from local origin would go stale and the renderer
  // would cull the whole swarm the moment it drifts out of frame (same reason fish-models.js
  // and bubble-trail.js turn this off).
  mesh.frustumCulled = false;
  mesh.count = 0;
  return { mesh, fade };
}

// A fixed pool of glowing burst particles, drawn the same way bubble-trail.js draws its bubbles:
// live ones packed into the first mesh.count slots, mesh.userData.alive holding the count.
function createBursts(burst) {
  const geometry = new THREE.SphereGeometry(1, 8, 6);
  const material = new THREE.MeshStandardMaterial({ color: burst.color, emissive: burst.color });
  const mesh = new THREE.InstancedMesh(geometry, material, burst.pool);
  mesh.name = 'pest-bursts';
  mesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
  mesh.frustumCulled = false;
  mesh.count = 0;
  mesh.userData.alive = 0;

  const pool = Array.from({ length: burst.pool }, () => ({ alive: false, age: 0, x: 0, y: 0, z: 0, dx: 0, dy: 0, dz: 0 }));
  let next = 0;
  const matrix = new THREE.Matrix4();

  function wake(at) {
    for (let i = 0; i < burst.particles; i += 1) {
      const particle = pool[next];
      next = (next + 1) % pool.length;
      // A random unit direction (Math.random, visual only, never read for gameplay).
      const theta = Math.random() * Math.PI * 2;
      const cosPhi = Math.random() * 2 - 1;
      const sinPhi = Math.sqrt(Math.max(0, 1 - cosPhi * cosPhi));
      particle.alive = true;
      particle.age = 0;
      particle.x = at.x;
      particle.y = at.y;
      particle.z = at.z;
      particle.dx = Math.cos(theta) * sinPhi * burst.speed;
      particle.dy = cosPhi * burst.speed;
      particle.dz = Math.sin(theta) * sinPhi * burst.speed;
    }
  }

  function advance(dt) {
    let alive = 0;
    for (const particle of pool) {
      if (!particle.alive) continue;
      particle.age += dt;
      if (particle.age >= burst.lifeSec) {
        particle.alive = false;
        continue;
      }
      particle.x += particle.dx * dt;
      particle.y += particle.dy * dt;
      particle.z += particle.dz * dt;
      const size = burst.size * (1 - particle.age / burst.lifeSec);
      matrix.makeScale(size, size, size);
      matrix.setPosition(particle.x, particle.y, particle.z);
      mesh.setMatrixAt(alive, matrix);
      alive += 1;
    }
    mesh.count = alive;
    mesh.userData.alive = alive;
    mesh.instanceMatrix.needsUpdate = true;
  }

  return { mesh, wake, advance };
}

export function createPestModels(pests, pestModel, { capacity }) {
  const group = new THREE.Group();
  const bodies = new Map();
  const eyes = new Map();

  for (const kind of pests.kinds) {
    const builder = BUILDERS[kind];
    const bodyMaterial = patchFade(new THREE.MeshStandardMaterial({ vertexColors: true, roughness: pestModel.roughness, transparent: true }));
    const eyeMaterial = patchFade(new THREE.MeshBasicMaterial({ vertexColors: true, transparent: true }));
    bodies.set(kind, createFadeInstancedMesh(builder.body(pestModel.colors), bodyMaterial, capacity, `pest-${kind}`));
    eyes.set(kind, createFadeInstancedMesh(builder.eyes(pestModel.colors), eyeMaterial, capacity, `pest-${kind}-eyes`));
  }
  for (const kind of pests.kinds) group.add(bodies.get(kind).mesh, eyes.get(kind).mesh);

  const bursts = createBursts(pestModel.burst);
  group.add(bursts.mesh);

  // Remembers each pest's last known heading, for the frames its horizontal speed sits below
  // the turning noise floor (parked mid-hover, or freshly spawned with no velocity yet).
  const lastYaw = new Map();
  const matrix = new THREE.Matrix4();
  const rotation = new THREE.Quaternion();
  const euler = new THREE.Euler();
  const scale = new THREE.Vector3(1, 1, 1);
  const position = new THREE.Vector3();
  const slots = new Map(pests.kinds.map((kind) => [kind, 0]));

  return {
    group,
    update(list, time, dt) {
      for (const kind of pests.kinds) slots.set(kind, 0);
      const seen = new Set();

      for (const pest of list) {
        seen.add(pest.id);
        const bodyMesh = bodies.get(pest.kind);
        const eyesMesh = eyes.get(pest.kind);
        if (!bodyMesh) continue;
        const index = slots.get(pest.kind);
        if (index >= capacity) continue;
        slots.set(pest.kind, index + 1);

        const horizontalSpeed = Math.hypot(pest.velocity.x, pest.velocity.z);
        let yaw;
        if (horizontalSpeed > 0.05) {
          yaw = Math.atan2(-pest.velocity.x, -pest.velocity.z);
          lastYaw.set(pest.id, yaw);
        } else {
          yaw = lastYaw.get(pest.id) ?? 0;
        }
        const roll = Math.sin(time * pestModel.wobbleSpeed + pest.id) * pestModel.wobble;
        euler.set(0, yaw, roll, 'YXZ');
        rotation.setFromEuler(euler);
        position.set(pest.position.x, pest.position.y, pest.position.z);
        matrix.compose(position, rotation, scale);

        bodyMesh.mesh.setMatrixAt(index, matrix);
        eyesMesh.mesh.setMatrixAt(index, matrix);
        bodyMesh.fade.setX(index, pest.fade);
        eyesMesh.fade.setX(index, pest.fade);
      }

      for (const kind of pests.kinds) {
        const count = slots.get(kind);
        const bodyMesh = bodies.get(kind);
        const eyesMesh = eyes.get(kind);
        bodyMesh.mesh.count = count;
        eyesMesh.mesh.count = count;
        bodyMesh.mesh.instanceMatrix.needsUpdate = true;
        eyesMesh.mesh.instanceMatrix.needsUpdate = true;
        bodyMesh.fade.needsUpdate = true;
        eyesMesh.fade.needsUpdate = true;
      }

      for (const id of lastYaw.keys()) {
        if (!seen.has(id)) lastYaw.delete(id);
      }

      bursts.advance(dt);
    },
    burst(at) {
      bursts.wake(at);
    },
  };
}
