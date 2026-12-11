import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { paint, namedPart, rodGeometry, createZoneMaterials, applyGrowth } from './part-helpers.js';

// Zone 4 (Campaign and Activation Team, global campaigns grown on a world): a seed globe turning slowly on a
// pedestal, held by a meridian ring and circled by an equator ring that lights up on bloom, with
// eight sprouts carrying small flags planted on its land. The ball and the sprouts are the moving
// parts (turned together by activateSeedGlobe() from the tank's time); the rest is merged by
// material. A corn field beside the pedestal is planted by zone-fields.js from look.crops.
// Colors, main dimensions and collider sizes: config.zoneModels['seed-globe'].

// Secondary shape constants (ruling P10).
const PEDESTAL_SEGMENTS = 32;
const COLUMN_SEGMENTS = 24;
const COLUMN_FLARE = 1.3;
const RING_SEGMENTS = { radial: 10, tubular: 96 };
const AXLE = { radius: 0.08, inset: 0.1 };
// How deep a sprout's base sits in the ball, so it reads as planted.
const ROOT_DEPTH = 0.05;
const STEM_SHARE = 0.7;
const LEAF_SEGMENTS = { width: 8, height: 6 };
const LEAF_THICKNESS = 0.12;
// The two leaves: where they leave the stem (share of the sprout's height), and how far they
// tilt up from flat.
const LEAVES = [
  { side: 1, at: 0.35 },
  { side: -1, at: 0.5 },
];
const LEAF_TILT = 0.5;
const FLAG_DEPTH = 0.02;

// Whether (lat, lon), in radians, is land on the globe: a fixed sum of waves over latitude and
// longitude above a threshold, so the continents are stable and the tests can check the sprouts.
export function isLand(lat, lon, land) {
  const value =
    land.waves.reduce((sum, wave) => sum + Math.sin(lat * wave.lat + wave.phase) * Math.cos(lon * wave.lon + wave.phase), 0) /
    land.waves.length;
  return value > land.threshold;
}

// The ball with its rings and axle as one sphere, and the pedestal as a cylinder up to the ring's
// underside. The sprouts stay soft.
export function seedGlobeColliders(look) {
  const { globe, rings, pedestal } = look;
  return [
    { type: 'sphere', x: 0, y: globe.centerY, z: 0, radius: globe.radius + rings.gap + rings.tube },
    { type: 'cylinder', x: 0, z: 0, radius: pedestal.baseRadius, yMin: 0, yMax: globe.centerY - globe.radius - rings.gap },
  ];
}

// The ball and its sprouts turn together about the tilted axis, once per globe.spinSec of the
// tank's time, so they hold still while a video plays.
export function activateSeedGlobe(landmark, look, seasonal = null) {
  const ball = landmark.getObjectByName('globe-ball');
  const sprouts = landmark.getObjectByName('globe-sprouts');
  const tilt = new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(0, 0, 1), look.globe.tilt);
  const spin = new THREE.Quaternion();
  const up = new THREE.Vector3(0, 1, 0);
  const flakes = seasonal?.snowGlobe ? landmark.getObjectByName('christmas-globe-flakes') : null;
  return (time) => {
    spin.setFromAxisAngle(up, ((time / look.globe.spinSec) % 1) * Math.PI * 2);
    ball.quaternion.multiplyQuaternions(tilt, spin);
    sprouts.quaternion.copy(ball.quaternion);
    if (flakes) {
      const attribute = flakes.geometry.attributes.position;
      snowGlobeFlakePositions(seasonal.snowGlobe, look, time, attribute.array);
      attribute.needsUpdate = true;
    }
  };
}

// Every flake stays in the shell between the ball's surface plus FLAKE_GAP (so it shows) and
// FLAKE_REACH of the dome radius (so it stays inside the glass), bob included.
const FLAKE_REACH = 0.93;
const FLAKE_GAP = 0.3;
const GOLDEN = 0.6180339887;
const BOB = { amplitude: 0.15, speed: 0.7 };

// Where every flake is at the tank's time t, relative to the globe's centre, as a flat xyz array
// (written into `out` when given, so a frame allocates nothing). Each flake keeps a base distance
// inside the shell, bobs by at most BOB.amplitude within it, and swirls about the vertical axis at
// snowGlobe.swirlSpeed, each at a slightly different pace.
export function snowGlobeFlakePositions(snowGlobe, look, time, out = new Float32Array(snowGlobe.flakes * 3)) {
  const dome = look.globe.radius * snowGlobe.radiusFactor;
  const inner = look.globe.radius + FLAKE_GAP + BOB.amplitude;
  const outer = dome * FLAKE_REACH - BOB.amplitude;
  for (let i = 0; i < snowGlobe.flakes; i += 1) {
    const a = (i * GOLDEN) % 1;
    const b = (i * GOLDEN * GOLDEN + 0.37) % 1;
    const c = (i * 0.7548776662 + 0.11) % 1;
    const reach = inner + (outer - inner) * Math.cbrt(c) + BOB.amplitude * Math.sin(time * BOB.speed + i * 1.3);
    const y = (2 * b - 1) * reach * 0.95;
    const flat = Math.sqrt(Math.max(0, reach * reach - y * y));
    const angle = a * Math.PI * 2 + time * snowGlobe.swirlSpeed * (0.7 + 0.6 * c);
    out[i * 3] = Math.cos(angle) * flat;
    out[i * 3 + 1] = y;
    out[i * 3 + 2] = Math.sin(angle) * flat;
  }
  return out;
}

// The glass dome over the globe and the flakes inside it, both kept out of the merge.
function buildSnowGlobe(look, snowGlobe) {
  const radius = look.globe.radius * snowGlobe.radiusFactor;
  const glass = new THREE.Mesh(
    new THREE.SphereGeometry(radius, 32, 20),
    new THREE.MeshStandardMaterial({ color: snowGlobe.color, transparent: true, opacity: snowGlobe.glassOpacity, depthWrite: false, roughness: 0.1 }),
  );
  glass.name = 'christmas-snow-globe';
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute('position', new THREE.BufferAttribute(snowGlobeFlakePositions(snowGlobe, look, 0), 3));
  geometry.boundingSphere = new THREE.Sphere(new THREE.Vector3(), radius);
  const flakes = new THREE.Points(
    geometry,
    new THREE.PointsMaterial({ color: snowGlobe.color, size: snowGlobe.flakeSize, transparent: true, depthWrite: false }),
  );
  flakes.name = 'christmas-globe-flakes';
  for (const mesh of [glass, flakes]) {
    mesh.position.set(0, look.globe.centerY, 0);
    mesh.userData.moving = true;
  }
  return [glass, flakes];
}

// The +Y axis turned by the tilt about Z: the axis the ball turns about, in the landmark's frame.
function tiltedAxis({ globe }) {
  return new THREE.Vector3(-Math.sin(globe.tilt), Math.cos(globe.tilt), 0);
}

// The outward direction at (lat, lon), in radians, in the ball's own frame (lon 0 faces +Z).
function surfaceNormal(lat, lon) {
  return new THREE.Vector3(Math.cos(lat) * Math.sin(lon), Math.sin(lat), Math.cos(lat) * Math.cos(lon));
}

// The ball, each vertex painted land or ocean.
function buildBall(look, material) {
  const { globe, colors } = look;
  const geometry = new THREE.SphereGeometry(globe.radius, globe.segments, globe.segments / 2);
  const { position } = geometry.attributes;
  const land = new THREE.Color(colors.land);
  const ocean = new THREE.Color(colors.ocean);
  const array = new Float32Array(position.count * 3);
  for (let i = 0; i < position.count; i += 1) {
    const lat = Math.asin(THREE.MathUtils.clamp(position.getY(i) / globe.radius, -1, 1));
    const lon = Math.atan2(position.getX(i), position.getZ(i));
    const color = isLand(lat, lon, globe.land) ? land : ocean;
    array.set([color.r, color.g, color.b], i * 3);
  }
  geometry.setAttribute('color', new THREE.Float32BufferAttribute(array, 3));
  const ball = new THREE.Mesh(geometry, material);
  ball.name = 'globe-ball';
  return ball;
}

// One sprout built along +Y from its base at the origin: a stem with two leaves, a flag pole up
// the middle and a flag off to +X at its top. Painted and non-indexed.
function sproutGeometry(sprouts, colors, flagColor) {
  const { height, stem, leaf, flagWidth, flagHeight, pole } = sprouts;
  const origin = { x: 0, y: 0, z: 0 };
  const parts = [paint(rodGeometry(origin, { x: 0, y: STEM_SHARE * height, z: 0 }, stem), colors.stem)];
  for (const { side, at } of LEAVES) {
    const blade = new THREE.SphereGeometry(0.5, LEAF_SEGMENTS.width, LEAF_SEGMENTS.height);
    blade.scale(leaf, LEAF_THICKNESS * leaf, leaf / 2);
    blade.translate((side * leaf) / 2, 0, 0);
    blade.rotateZ(side * LEAF_TILT);
    blade.translate(0, at * height, 0);
    parts.push(paint(blade, colors.leaf));
  }
  parts.push(paint(rodGeometry(origin, { x: 0, y: height, z: 0 }, pole), colors.trim));
  const flag = new THREE.BoxGeometry(flagWidth, flagHeight, FLAG_DEPTH);
  flag.translate(flagWidth / 2 + pole, height - flagHeight / 2, 0);
  parts.push(paint(flag, flagColor));
  return mergeGeometries(parts.map((part) => (part.index ? part.toNonIndexed() : part)), false);
}

// The eight sprouts as one mesh in the ball's frame, each stood on its spot's outward normal. Every
// vertex carries its sprout's base point (growthBase), so the bloom grows each from its own root.
function buildSprouts(look, uGrowth) {
  const { globe, sprouts, colors, roughness } = look;
  const toRad = THREE.MathUtils.degToRad;
  const up = new THREE.Vector3(0, 1, 0);
  const geometries = sprouts.spots.map((spot, i) => {
    const geometry = sproutGeometry(sprouts, colors, colors.flags[i % colors.flags.length]);
    const normal = surfaceNormal(toRad(spot.lat), toRad(spot.lon));
    const base = normal.clone().multiplyScalar(globe.radius - ROOT_DEPTH);
    geometry.applyQuaternion(new THREE.Quaternion().setFromUnitVectors(up, normal));
    geometry.translate(base.x, base.y, base.z);
    const count = geometry.attributes.position.count;
    const bases = new Float32Array(count * 3);
    for (let v = 0; v < count; v += 1) bases.set([base.x, base.y, base.z], v * 3);
    geometry.setAttribute('growthBase', new THREE.Float32BufferAttribute(bases, 3));
    return geometry;
  });
  const material = applyGrowth(new THREE.MeshStandardMaterial({ vertexColors: true, roughness }), uGrowth, { baseAttribute: 'growthBase' });
  material.name = 'seed-globe-sprouts';
  const mesh = new THREE.Mesh(mergeGeometries(geometries, false), material);
  mesh.name = 'globe-sprouts';
  return mesh;
}

function buildPedestal(look, material) {
  const { globe, rings, pedestal, colors } = look;
  const base = new THREE.CylinderGeometry(pedestal.baseRadius, pedestal.baseRadius, pedestal.baseHeight, PEDESTAL_SEGMENTS);
  base.translate(0, pedestal.baseHeight / 2, 0);
  const top = globe.centerY - globe.radius - rings.gap - rings.tube;
  const height = top - pedestal.baseHeight;
  const column = new THREE.CylinderGeometry(pedestal.columnRadius, pedestal.columnRadius * COLUMN_FLARE, height, COLUMN_SEGMENTS);
  column.translate(0, pedestal.baseHeight + height / 2, 0);
  return namedPart('globe-pedestal', [base, column], colors.pedestal, material);
}

// The meridian ring (in the XY plane, which holds the tilted axis), the equator ring (square to
// the axis) and the two axle pins from the ball out to the meridian.
function buildFrame(look, materials) {
  const { globe, rings, colors } = look;
  const outer = globe.radius + rings.gap;
  const meridian = new THREE.TorusGeometry(outer, rings.tube, RING_SEGMENTS.radial, RING_SEGMENTS.tubular);
  meridian.translate(0, globe.centerY, 0);
  const equator = new THREE.TorusGeometry(outer, rings.tube, RING_SEGMENTS.radial, RING_SEGMENTS.tubular);
  equator.rotateX(Math.PI / 2);
  equator.rotateZ(globe.tilt);
  equator.translate(0, globe.centerY, 0);
  const center = new THREE.Vector3(0, globe.centerY, 0);
  const axis = tiltedAxis(look);
  const pins = [1, -1].map((side) => {
    const from = center.clone().addScaledVector(axis, side * (globe.radius - AXLE.inset));
    const to = center.clone().addScaledVector(axis, side * (outer + rings.tube));
    return rodGeometry(from, to, AXLE.radius);
  });
  return [
    namedPart('globe-meridian', meridian, colors.trim, materials.opaque),
    namedPart('globe-equator', equator, colors.ring, materials.lights),
    namedPart('globe-axle', pins, colors.trim, materials.opaque),
  ];
}

export function buildSeedGlobe(look, { seasonal = null } = {}) {
  const materials = createZoneMaterials('seed-globe', look);
  const sproutGrowth = { value: look.sprouts.growth };
  const tilt = new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(0, 0, 1), look.globe.tilt);

  const group = new THREE.Group();
  group.name = 'seed-globe';
  const ball = buildBall(look, materials.opaque);
  const sprouts = buildSprouts(look, sproutGrowth);
  for (const mesh of [ball, sprouts]) {
    mesh.position.set(0, look.globe.centerY, 0);
    mesh.quaternion.copy(tilt);
    mesh.userData.moving = true;
  }
  group.add(ball, sprouts, buildPedestal(look, materials.opaque), ...buildFrame(look, materials));
  if (seasonal?.snowGlobe) group.add(...buildSnowGlobe(look, seasonal.snowGlobe));

  group.userData.lightMaterials = [materials.lights];
  group.userData.growth = [{ uniform: sproutGrowth, base: look.sprouts.growth }];
  return group;
}
