import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { paint } from './part-helpers.js';
import { createBubbleTrail } from './bubble-trail.js';

// Torpedoes (demo design section 5.2): one small lathed body, painted per part like the fish
// and the pests (src/scene/pest-models.js), drawn as one InstancedMesh, plus a shared bubble
// trail. Local frame: nose toward -Z, up +Y, centered on the origin.

// Secondary body dimensions (P10): the pool, speed and colors come from config; these are the
// small shape numbers that only this file needs.
const NOSE_LENGTH = 0.18;
const NOSE_SEGMENTS = 12;
const BODY_SEGMENTS = 14;
const TAIL_TAPER_FACTOR = 1.4; // the rounded tail cap's length, as a multiple of the body radius
const TAIL_TAPER_STEPS = 6;
const BAND_LENGTH = 0.08;
const BAND_RADIUS_FACTOR = 1.05;
const BAND_SEGMENTS = 14;
const FIN_LENGTH = 0.14;
const FIN_THICKNESS = 0.015;
const FIN_COUNT = 4;
const FIN_MARGIN = 0.01; // keeps the fins from poking past the tail tip

const NEG_Z = new THREE.Vector3(0, 0, -1);

// Lathe points run (radius, z); rotateX(PI / 2) turns that z straight into world Z, the same
// trick fish-models.js and pest-models.js use for their own lathed bodies.
function latheAlongZ(profile, segments) {
  const geometry = new THREE.LatheGeometry(profile.map(([r, z]) => new THREE.Vector2(r, z)), segments);
  geometry.rotateX(Math.PI / 2);
  return geometry;
}

// A cylinder along Z instead of three.js's default Y, the same rotateX(PI / 2) trick.
function cylinderAlongZ(radius, length, segments) {
  const geometry = new THREE.CylinderGeometry(radius, radius, length, segments);
  geometry.rotateX(Math.PI / 2);
  return geometry;
}

// A cone along Z, apex toward -Z (rotateX(-PI / 2) flips the default apex-up cone that way).
function coneTowardNegZ(radius, height, segments) {
  const geometry = new THREE.ConeGeometry(radius, height, segments);
  geometry.rotateX(-Math.PI / 2);
  return geometry;
}

// The body's radius as a function of z: a flat run from the nose to the tail, then a
// quarter-circle taper down to a point, so the tail reads as rounded rather than chopped off.
function bodyProfile(radius, length) {
  const half = length / 2;
  const noseBaseZ = -half + NOSE_LENGTH;
  const taperLength = radius * TAIL_TAPER_FACTOR;
  const taperStartZ = half - taperLength;
  const points = [
    [radius, noseBaseZ],
    [radius, taperStartZ],
  ];
  for (let i = 1; i <= TAIL_TAPER_STEPS; i += 1) {
    const angle = (i / TAIL_TAPER_STEPS) * (Math.PI / 2);
    points.push([radius * Math.cos(angle), taperStartZ + Math.sin(angle) * taperLength]);
  }
  return points;
}

function buildFin(angle, bodyRadius, finSpan, tailZ) {
  const geometry = new THREE.BoxGeometry(finSpan, FIN_THICKNESS, FIN_LENGTH);
  geometry.translate(bodyRadius + finSpan / 2, 0, tailZ);
  geometry.applyMatrix4(new THREE.Matrix4().makeRotationZ(angle));
  return geometry;
}

// One merged, vertex-colored body: the hull, the band, the nose cone and four tail fins.
function buildBodyGeometry(torpedoModel) {
  const { colors, length, radius, finSpan } = torpedoModel;
  const half = length / 2;
  const noseBaseZ = -half + NOSE_LENGTH;
  const tailZ = half - FIN_LENGTH / 2 - FIN_MARGIN;

  const parts = [
    paint(latheAlongZ(bodyProfile(radius, length), BODY_SEGMENTS), colors.body),
    // The band sits just behind the middle: its own length starts at z = 0.
    paint(place(cylinderAlongZ(radius * BAND_RADIUS_FACTOR, BAND_LENGTH, BAND_SEGMENTS), BAND_LENGTH / 2), colors.band),
    paint(place(coneTowardNegZ(radius, NOSE_LENGTH, NOSE_SEGMENTS), noseBaseZ - NOSE_LENGTH / 2), colors.nose),
  ];
  for (let i = 0; i < FIN_COUNT; i += 1) {
    parts.push(paint(buildFin((i * Math.PI) / 2, radius, finSpan, tailZ), colors.body));
  }
  return mergeGeometries(parts, false);
}

function place(geometry, z) {
  geometry.translate(0, 0, z);
  return geometry;
}

export function createTorpedoModels(torpedoes, torpedoModel) {
  const group = new THREE.Group();

  const geometry = buildBodyGeometry(torpedoModel);
  const material = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: torpedoModel.roughness });
  const bodies = new THREE.InstancedMesh(geometry, material, torpedoes.pool);
  bodies.name = 'torpedo-bodies';
  bodies.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
  // Torpedoes streak across the tank; the bounding sphere sized from local origin would go
  // stale, the same reason bubble-trail.js and pest-models.js turn this off.
  bodies.frustumCulled = false;
  bodies.count = 0;
  group.add(bodies);

  const trail = createBubbleTrail(torpedoModel.trail, { maxSpeed: torpedoes.speed, color: torpedoModel.colors.trail });
  trail.mesh.name = 'torpedo-trail';
  group.add(trail.mesh);

  const matrix = new THREE.Matrix4();
  const quaternion = new THREE.Quaternion();
  const position = new THREE.Vector3();
  const scale = new THREE.Vector3(1, 1, 1);

  // Per torpedo id: its last known position, and the distance travelled since the last bubble.
  // One shared trail pool serves every torpedo, spacing its bubbles by distance, not by frame.
  const lastPosition = new Map();
  const pending = new Map();

  function updateTrail(list) {
    const seen = new Set();
    for (const torpedo of list) {
      seen.add(torpedo.id);
      const prev = lastPosition.get(torpedo.id);
      if (prev) {
        const moved = Math.hypot(
          torpedo.position.x - prev.x,
          torpedo.position.y - prev.y,
          torpedo.position.z - prev.z,
        );
        const travelled = (pending.get(torpedo.id) ?? 0) + moved;
        const steps = Math.floor(travelled / torpedoModel.trail.spacing);
        for (let i = 0; i < steps; i += 1) trail.emitAt(torpedo.position);
        pending.set(torpedo.id, travelled - steps * torpedoModel.trail.spacing);
      } else {
        pending.set(torpedo.id, 0);
      }
      lastPosition.set(torpedo.id, { ...torpedo.position });
    }
    for (const id of lastPosition.keys()) {
      if (!seen.has(id)) {
        lastPosition.delete(id);
        pending.delete(id);
      }
    }
  }

  return {
    group,
    update(list, dt) {
      bodies.count = list.length;
      for (let i = 0; i < list.length; i += 1) {
        const torpedo = list[i];
        quaternion.setFromUnitVectors(NEG_Z, new THREE.Vector3(torpedo.direction.x, torpedo.direction.y, torpedo.direction.z));
        position.set(torpedo.position.x, torpedo.position.y, torpedo.position.z);
        matrix.compose(position, quaternion, scale);
        bodies.setMatrixAt(i, matrix);
      }
      bodies.instanceMatrix.needsUpdate = true;
      updateTrail(list);
      trail.advance(dt);
    },
  };
}
