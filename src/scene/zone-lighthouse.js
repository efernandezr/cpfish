import * as THREE from 'three';
import { namedPart, rodGeometry, createZoneMaterials } from './part-helpers.js';
import { beamMaterial, beamGeometry } from './sub-parts.js';

// Zone 1 (Lighthouses): the lighthouse that stands where the silo stood, beside the barn. A
// tapered white tower with red bands on a rock base, a gallery with a railing, a glass lantern
// room with a warm lamp, and a soft beam that turns with the tank's time. Each builder below
// returns one named part; buildLighthouse() puts them straight into one group (no nested groups)
// so landmarks.js can merge the fixed parts by material and keep the beam apart.
// Colors, main dimensions and collider sizes: config.zoneModels['barn-lighthouse'].

// Secondary shape constants (ruling P10).
const ROCK_SIDES = 9;
const ROCK_TOP_FACTOR = 0.85;
// Boulders around the rock's foot: angle around the axis (radians) and radius. Each sits just
// inside the base collider (see buildRock()).
const BOULDERS = [
  { angle: 0.3, radius: 0.8 },
  { angle: 1.6, radius: 0.6 },
  { angle: 2.7, radius: 0.75 },
  { angle: 3.9, radius: 0.55 },
  { angle: 5.1, radius: 0.7 },
];
const BOULDER_HEIGHT = 0.5;
const BOULDER_INSET = 0.05;
const TOWER_SEGMENTS = 32;
const BAND_OFFSET = 0.02;
const WINDOW = { width: 0.35, height: 0.55, depth: 0.12 };
const RING_SEGMENTS = { radial: 6, tubular: 48 };
const MULLION_RADIUS = 0.05;
const GLASS_INSET = 0.02;
const GLASS_SEGMENTS = 24;
const LAMP_SEGMENTS = { width: 24, height: 16 };
const ROOF_OVERHANG = 0.25;
const ROOF_SEGMENTS = 24;

// Heights in the lighthouse's frame (y 0 is the sand).
function levels({ base, tower, gallery, lantern }) {
  const towerTop = base.height + tower.height;
  const deck = towerTop + gallery.thickness;
  const lanternTop = deck + lantern.height;
  const roofTop = lanternTop + lantern.roofHeight;
  return { towerTop, deck, lampY: deck + lantern.height / 2, lanternTop, roofTop, top: roofTop + lantern.finial };
}

// The tower's radius at height y: bottomRadius at the rock top, topRadius at the tower top.
function towerRadius(y, { base, tower }) {
  const t = (y - base.height) / tower.height;
  return tower.bottomRadius + (tower.topRadius - tower.bottomRadius) * t;
}

// A flat ring of radius `radius` at height y.
function flatRing(radius, tube, y) {
  const ring = new THREE.TorusGeometry(radius, tube, RING_SEGMENTS.radial, RING_SEGMENTS.tubular);
  ring.rotateX(Math.PI / 2);
  ring.translate(0, y, 0);
  return ring;
}

// Rods standing upright, evenly spaced on a circle, from y0 to y1.
function uprights(count, radius, rod, y0, y1) {
  return Array.from({ length: count }, (_, i) => {
    const angle = (i / count) * Math.PI * 2;
    const x = Math.cos(angle) * radius;
    const z = Math.sin(angle) * radius;
    return rodGeometry({ x, y: y0, z }, { x, y: y1, z }, rod);
  });
}

function buildRock(look, material) {
  const { base } = look;
  const rock = new THREE.CylinderGeometry(base.radius * ROCK_TOP_FACTOR, base.radius, base.height + base.sink, ROCK_SIDES);
  rock.translate(0, (base.height - base.sink) / 2, 0);
  const boulders = BOULDERS.map(({ angle, radius }) => {
    const boulder = new THREE.IcosahedronGeometry(radius, 1);
    const distance = base.radius - radius - BOULDER_INSET;
    boulder.translate(Math.cos(angle) * distance, BOULDER_HEIGHT, Math.sin(angle) * distance);
    return boulder;
  });
  return namedPart('lighthouse-rock', [rock, ...boulders], look.colors.rock, material);
}

function buildTower(look, material) {
  const { base, tower } = look;
  const geometry = new THREE.CylinderGeometry(tower.topRadius, tower.bottomRadius, tower.height, TOWER_SEGMENTS);
  geometry.translate(0, base.height + tower.height / 2, 0);
  return namedPart('lighthouse-tower', geometry, look.colors.tower, material);
}

function buildBands(look, material) {
  const { base, tower } = look;
  const bands = Array.from({ length: tower.bands }, (_, i) => {
    const y = base.height + (tower.height * (2 * i + 1)) / (2 * tower.bands);
    const yTop = y + tower.bandHeight / 2;
    const yBottom = y - tower.bandHeight / 2;
    const band = new THREE.CylinderGeometry(
      towerRadius(yTop, look) + BAND_OFFSET,
      towerRadius(yBottom, look) + BAND_OFFSET,
      tower.bandHeight,
      TOWER_SEGMENTS,
      1,
      true,
    );
    band.translate(0, y, 0);
    return band;
  });
  return namedPart('lighthouse-bands', bands, look.colors.band, material);
}

// Small windows on the tower's +Z side, between the bands, half sunk into the wall.
function buildWindows(look, material) {
  const { base, tower } = look;
  const windows = Array.from({ length: tower.bands - 1 }, (_, i) => {
    const y = base.height + (tower.height * (i + 1)) / tower.bands;
    const pane = new THREE.BoxGeometry(WINDOW.width, WINDOW.height, WINDOW.depth);
    pane.translate(0, y, towerRadius(y, look));
    return pane;
  });
  return namedPart('lighthouse-windows', windows, look.colors.trim, material);
}

function buildGallery(look, material) {
  const { gallery } = look;
  const { towerTop } = levels(look);
  const deck = new THREE.CylinderGeometry(gallery.radius, gallery.radius, gallery.thickness, TOWER_SEGMENTS);
  deck.translate(0, towerTop + gallery.thickness / 2, 0);
  return namedPart('lighthouse-gallery', deck, look.colors.trim, material);
}

function buildRailing(look, material) {
  const { gallery } = look;
  const { deck } = levels(look);
  const radius = gallery.radius - gallery.rail;
  const posts = uprights(gallery.posts, radius, gallery.rail, deck, deck + gallery.railHeight);
  const ring = flatRing(radius, gallery.rail, deck + gallery.railHeight);
  return namedPart('lighthouse-railing', [...posts, ring], look.colors.trim, material);
}

function buildLanternFrame(look, material) {
  const { lantern } = look;
  const { deck, lanternTop } = levels(look);
  const mullions = uprights(lantern.mullions, lantern.radius, MULLION_RADIUS, deck, lanternTop);
  const ring = flatRing(lantern.radius, MULLION_RADIUS, lanternTop);
  return namedPart('lighthouse-lantern-frame', [...mullions, ring], look.colors.trim, material);
}

function buildGlass(look, material) {
  const { lantern } = look;
  const { lampY } = levels(look);
  const radius = lantern.radius - GLASS_INSET;
  const glass = new THREE.CylinderGeometry(radius, radius, lantern.height, GLASS_SEGMENTS, 1, true);
  glass.translate(0, lampY, 0);
  return namedPart('lighthouse-glass', glass, look.colors.glass, material);
}

function buildLamp(look, material) {
  const { lampY } = levels(look);
  const lamp = new THREE.SphereGeometry(look.lamp.radius, LAMP_SEGMENTS.width, LAMP_SEGMENTS.height);
  lamp.translate(0, lampY, 0);
  return namedPart('lighthouse-lamp', lamp, look.colors.lamp, material);
}

function buildRoof(look, material) {
  const { lantern } = look;
  const { lanternTop, roofTop } = levels(look);
  const roof = new THREE.ConeGeometry(lantern.radius + ROOF_OVERHANG, lantern.roofHeight, ROOF_SEGMENTS);
  roof.translate(0, lanternTop + lantern.roofHeight / 2, 0);
  const finial = new THREE.SphereGeometry(lantern.finial / 2, LAMP_SEGMENTS.width / 2, LAMP_SEGMENTS.height / 2);
  finial.translate(0, roofTop + lantern.finial / 2, 0);
  return namedPart('lighthouse-roof', [roof, finial], look.colors.band, material);
}

// Christmas: a white cone a little wider than the lantern roof (overhang) and `thickness` taller,
// standing on the lantern top, so snow lies over the whole roof.
function buildSnowCap(look, material, cap) {
  const { lantern } = look;
  const { lanternTop } = levels(look);
  const height = lantern.roofHeight + cap.thickness;
  const cone = new THREE.ConeGeometry(lantern.radius + ROOF_OVERHANG + cap.overhang, height, ROOF_SEGMENTS);
  cone.translate(0, lanternTop + height / 2, 0);
  return namedPart('lighthouse-snow-cap', cone, cap.color, material);
}

// The soft additive cone from the lamp, along +Z and leaning slightly down. It turns about the
// lighthouse's axis (activateLighthouse()), so it is a moving part with no children.
function buildBeam(look) {
  const { beam, colors } = look;
  const geometry = beamGeometry(beam.length, beam.nearRadius, beam.farRadius);
  geometry.rotateX(beam.tilt);
  const mesh = new THREE.Mesh(geometry, beamMaterial(colors.beam, beam.opacity));
  mesh.name = 'lighthouse-beam';
  mesh.userData.moving = true;
  return mesh;
}

// seasonal: the season's block (config.seasonal, passed by createLandmark); its lighthouseCap is the
// Christmas snow cap look, absent when the season is off.
export function buildLighthouse(look, { seasonal = null } = {}) {
  const cap = seasonal?.lighthouseCap ?? null;
  const { at, colors, lamp } = look;
  const materials = createZoneMaterials('barn-lighthouse', look);
  // The lamp is warm from the start; it is not a bloom light.
  const lampMaterial = new THREE.MeshStandardMaterial({ color: colors.lamp, emissive: colors.lamp, emissiveIntensity: lamp.glow });
  lampMaterial.name = 'barn-lighthouse-lamp';

  const group = new THREE.Group();
  group.name = 'lighthouse';
  const parts = [
    buildRock(look, materials.opaque),
    buildTower(look, materials.opaque),
    buildBands(look, materials.opaque),
    buildWindows(look, materials.lights),
    buildGallery(look, materials.opaque),
    buildRailing(look, materials.opaque),
    buildLanternFrame(look, materials.opaque),
    buildGlass(look, materials.glass),
    buildLamp(look, lampMaterial),
    buildRoof(look, materials.opaque),
  ];
  if (cap) parts.push(buildSnowCap(look, materials.opaque, cap));
  // Built around the lighthouse's own axis, then moved to `at` in the landmark's frame.
  for (const part of parts) {
    part.geometry.translate(at.x, 0, at.z);
    group.add(part);
  }
  const beam = buildBeam(look);
  beam.position.set(at.x, levels(look).lampY, at.z);
  group.add(beam);

  group.userData.lightMaterials = [materials.lights, materials.glass];
  return group;
}

export function lighthouseColliders(look) {
  const { at, base, tower, gallery, lantern } = look;
  const top = base.height + tower.height + gallery.thickness + lantern.height + lantern.roofHeight + lantern.finial;
  return [
    { type: 'cylinder', x: at.x, z: at.z, radius: base.radius, yMin: -base.sink, yMax: base.height },
    { type: 'cylinder', x: at.x, z: at.z, radius: tower.bottomRadius, yMin: 0, yMax: top },
  ];
}

// The Syngenta white wordmark for the barn (Plan 4b spec 6): one plane exactly the logo's shape
// (decal.width by width / aspect, never stretched), its texture the shipped white PNG, placed in
// the barn's own frame at decal.offset and turned by decal.yaw to face out of the long wall. Its
// clear space is decal.margin inside the wall's edges (tests/scene/barn-decal.test.js). 1 draw
// call. loadTexture: the texture loader (a stub in tests).
export function createBarnDecal(decal, { loadTexture = (url) => new THREE.TextureLoader().load(url) } = {}) {
  const texture = loadTexture(decal.url);
  texture.colorSpace = THREE.SRGBColorSpace;
  const material = new THREE.MeshStandardMaterial({
    map: texture,
    transparent: true,
    depthWrite: false,
    roughness: decal.roughness,
    metalness: 0,
    // Drawn just over the planks, never fighting them for depth at a distance.
    polygonOffset: true,
    polygonOffsetFactor: -2,
  });
  const mesh = new THREE.Mesh(new THREE.PlaneGeometry(decal.width, decal.width / decal.aspect), material);
  mesh.name = 'barn-decal';
  mesh.position.set(decal.offset.x, decal.offset.y, decal.offset.z);
  mesh.rotation.y = decal.yaw;
  return mesh;
}

// The beam turns once every beam.periodSec of the tank's time, so it holds still while a video
// plays (the game stops the time it passes to environment.update).
// With the season on, its colour swaps between seasonal.beam.colors every swapSec.
export function activateLighthouse(landmark, look, seasonal = null) {
  const beam = landmark.getObjectByName('lighthouse-beam');
  const season = seasonal?.beam ?? null;
  return (time) => {
    if (season) {
      const index = Math.floor(time / season.swapSec) % season.colors.length;
      beam.material.uniforms.uColor.value.set(season.colors[index]);
    }
    beam.rotation.y = ((time / look.beam.periodSec) % 1) * Math.PI * 2;
  };
}
