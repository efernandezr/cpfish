import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { paint, rodGeometry, namedPart } from './part-helpers.js';
import { svgShapesFromText, extrudeShapes } from './svg-shapes.js';
import { createLightString } from './light-string.js';

// Zone 2 (Lynx Marketing, AI brought back to the field): a sensor mast carrying a tilted solar
// panel with the Lynx logo in 3D on a cream strip along its bottom (the eye's star glowing), and
// three quadcopter drones flying slow loops over a wide crop field, each sliding a translucent
// Air Blue scan rectangle along the rows under it. The mast stands at the origin; the drones,
// rotors and scans are one InstancedMesh each, moved by activateDroneField() from the tank's time.
// Colors, main dimensions and collider sizes: config.zoneModels['drone-field'].

// Secondary shape constants (ruling P10).
const PAD_SEGMENTS = 24;
const POLE_SEGMENTS = 16;
const BODY_SEGMENTS = { width: 16, height: 10 };
const POD = { radius: 0.08, height: 0.12, segments: 10 };
// The drone's small light, under the nose (-Z), as fractions of the body's size.
const NOSE_LIGHT = { radius: 0.07, y: -0.35, z: -0.4 };
const BLADE = { thickness: 0.02, chord: 0.1 };
const HUB = { radius: 0.04, height: 0.06, segments: 8 };
// The gap between the panel's face and the layers on it (gutter backing, strip, cells, logo).
const INK_GAP = 0.005;
// The Christmas ribbon: its width and how far it stands proud of the box, as shares of the box's size.
const RIBBON = { width: 0.18, proud: 0.02 };
// The Lynx logo file: 173 SVG units wide; the eye is left of x 60, the wordmark right of it.
const LYNX_WIDTH = 173;
const EYE_SPLIT_X = 60;

const defaultFetchText = (url) =>
  fetch(url).then((response) => {
    if (!response.ok) throw new Error(`${url}: HTTP ${response.status}`);
    return response.text();
  });

// Where drone `drone` is at tank time `time`: an ellipse around its center at its height, with a
// gentle bob, heading along the loop (yaw 0 faces -Z, the sub's convention). Pure math, so the
// drones freeze with the tank's time and the tests can check the path.
export function dronePose(drone, time, bob) {
  const angle = drone.phase + (time / drone.periodSec) * Math.PI * 2;
  const x = drone.center.x + drone.radiusX * Math.cos(angle);
  const z = drone.center.z + drone.radiusZ * Math.sin(angle);
  const y = drone.height + bob * Math.sin(angle * 2);
  const dx = -drone.radiusX * Math.sin(angle);
  const dz = drone.radiusZ * Math.cos(angle);
  return { x, y, z, yaw: Math.atan2(-dx, -dz) };
}

// Where the solar panel sits: its middle at the bracket, standoff in front of the pole's axis,
// turned about x so its face (+Z) leans back by `tilt` toward the surface. Every panel, logo and
// star geometry is built flat in the panel's own frame (face +Z) and moved by this matrix.
export function panelMatrix({ mast, panel }) {
  const middle = new THREE.Vector3(0, mast.height - panel.bracket / 2, panel.standoff + panel.thickness / 2);
  return new THREE.Matrix4().makeRotationX(-panel.tilt).setPosition(middle);
}

// The eight corners of the box that holds the panel and the logo standing on its strip.
function panelCorners(look) {
  const { panel, logo } = look;
  const matrix = panelMatrix(look);
  const back = -panel.thickness / 2;
  const front = panel.thickness / 2 + INK_GAP + logo.depth;
  const corners = [];
  for (const x of [-panel.width / 2, panel.width / 2]) {
    for (const y of [-panel.height / 2, panel.height / 2]) {
      for (const z of [back, front]) corners.push(new THREE.Vector3(x, y, z).applyMatrix4(matrix));
    }
  }
  return corners;
}

// The top of the tilted panel, the mast's highest point.
export function mastTop(look) {
  return Math.max(...panelCorners(look).map((corner) => corner.y));
}

// Only the mast is solid: the pole on its pad, and the panel (with its bracket and logo) as one
// box around it. The drones and their scans are soft.
export function droneFieldColliders(look) {
  const { mast } = look;
  const box = new THREE.Box3().setFromPoints(panelCorners(look));
  return [
    { type: 'cylinder', x: 0, z: 0, radius: mast.colliderRadius, yMin: 0, yMax: mast.height },
    {
      type: 'box',
      x: 0,
      z: (box.min.z + box.max.z) / 2,
      halfX: (box.max.x - box.min.x) / 2,
      halfZ: (box.max.z - box.min.z) / 2,
      yaw: 0,
      yMin: box.min.y,
      yMax: box.max.y,
    },
  ];
}

// The four motors' spots on a drone, on its diagonals.
function motorSpots({ drone }) {
  const reach = drone.armLength / Math.SQRT2;
  return [
    { x: reach, z: reach },
    { x: -reach, z: reach },
    { x: -reach, z: -reach },
    { x: reach, z: -reach },
  ];
}

function buildMast(look, material) {
  const { mast, colors } = look;
  const pad = new THREE.CylinderGeometry(mast.padRadius, mast.padRadius, mast.padHeight, PAD_SEGMENTS);
  pad.translate(0, mast.padHeight / 2, 0);
  const poleHeight = mast.height - mast.padHeight;
  const pole = new THREE.CylinderGeometry(mast.poleRadius, mast.poleRadius, poleHeight, POLE_SEGMENTS);
  pole.translate(0, mast.padHeight + poleHeight / 2, 0);
  // The bracket: a short square arm from the pole top to the panel's back.
  const { bracket, standoff } = look.panel;
  const arm = new THREE.BoxGeometry(bracket, bracket, standoff);
  arm.translate(0, mast.height - bracket / 2, standoff / 2);
  return [
    namedPart('mast-pad', pad, colors.pad, material),
    namedPart('mast-pole', pole, colors.mast, material),
    namedPart('mast-bracket', arm, colors.mast, material),
  ];
}

// One drone at its own origin, nose toward -Z: a flattened body, four arms to four motor pods, a
// small light under the nose. Painted, non-indexed, merged into one geometry.
function droneGeometry(look) {
  const { drone, colors } = look;
  const body = new THREE.SphereGeometry(1, BODY_SEGMENTS.width, BODY_SEGMENTS.height);
  body.scale(drone.bodyWidth / 2, drone.bodyHeight / 2, drone.bodyWidth / 2);
  const parts = [paint(body, colors.body)];
  for (const spot of motorSpots(look)) {
    parts.push(paint(rodGeometry({ x: 0, y: 0, z: 0 }, { x: spot.x, y: 0, z: spot.z }, drone.armRadius), colors.arm));
    const pod = new THREE.CylinderGeometry(POD.radius, POD.radius, POD.height, POD.segments);
    pod.translate(spot.x, 0, spot.z);
    parts.push(paint(pod, colors.arm));
  }
  const light = new THREE.SphereGeometry(NOSE_LIGHT.radius, 10, 8);
  light.translate(0, NOSE_LIGHT.y * drone.bodyHeight, NOSE_LIGHT.z * drone.bodyWidth);
  parts.push(paint(light, colors.droneLight));
  return mergeGeometries(parts.map((part) => (part.index ? part.toNonIndexed() : part)), false);
}

// One two-blade prop around its hub, flat in the xz plane.
function rotorGeometry(look) {
  const blade = new THREE.BoxGeometry(2 * look.drone.rotorRadius, BLADE.thickness, BLADE.chord);
  const hub = new THREE.CylinderGeometry(HUB.radius, HUB.radius, HUB.height, HUB.segments);
  const parts = [blade, hub].map((part) => paint(part.toNonIndexed(), look.colors.rotor));
  return mergeGeometries(parts, false);
}

function instanced(name, geometry, material, count) {
  const mesh = new THREE.InstancedMesh(geometry, material, count);
  mesh.name = name;
  // The instances move every frame, so a bounding sphere computed once would cull them wrongly.
  mesh.frustumCulled = false;
  mesh.userData.moving = true;
  return mesh;
}

// A present's ribbon: a flat cross over the box, centred on it, unit size.
function ribbonGeometry() {
  const long = 1 + 2 * RIBBON.proud;
  const a = new THREE.BoxGeometry(long, long, RIBBON.width);
  const b = new THREE.BoxGeometry(RIBBON.width, long, long);
  const top = new THREE.BoxGeometry(long, RIBBON.width, long);
  return mergeGeometries([a, b, top].map((part) => part.toNonIndexed()), false);
}

// Puts every drone, its four rotors and its scan (and its Christmas present, when the season
// brings one) where they are at tank time `time`.
function placeDrones({ bodies, rotors, scans, presents, ribbons }, look, time, drop = 0) {
  const position = new THREE.Vector3();
  const rotation = new THREE.Quaternion();
  const euler = new THREE.Euler();
  // The body matrix carries the drone's scale, so the rotors (body times local) grow with it.
  const size = new THREE.Vector3().setScalar(look.drone.scale);
  const body = new THREE.Matrix4();
  const local = new THREE.Matrix4();
  const rotor = new THREE.Matrix4();
  const scan = new THREE.Matrix4();
  const spots = motorSpots(look);
  const gift = new THREE.Matrix4();
  const rotorY = POD.height / 2 + BLADE.thickness;
  look.drones.forEach((drone, i) => {
    const pose = dronePose(drone, time, look.drone.bob);
    // Nose slightly down: a small turn about x after the heading.
    rotation.setFromEuler(euler.set(-look.drone.tilt, pose.yaw, 0, 'YXZ'));
    body.compose(position.set(pose.x, pose.y, pose.z), rotation, size);
    bodies.setMatrixAt(i, body);
    spots.forEach((spot, k) => {
      local.makeRotationY((k % 2 === 0 ? 1 : -1) * time * look.drone.rotorSpin);
      local.setPosition(spot.x, rotorY, spot.z);
      rotors.setMatrixAt(4 * i + k, rotor.multiplyMatrices(body, local));
    });
    scan.makeRotationY(pose.yaw);
    scan.setPosition(pose.x, look.scan.y, pose.z);
    scans.setMatrixAt(i, scan);
    if (presents) {
      // Hangs level under the drone, turning with its heading only.
      gift.makeRotationY(pose.yaw).setPosition(pose.x, pose.y - drop, pose.z);
      presents.setMatrixAt(i, gift);
      ribbons.setMatrixAt(i, gift);
    }
  });
  for (const mesh of [bodies, rotors, scans, presents, ribbons].filter(Boolean)) mesh.instanceMatrix.needsUpdate = true;
}

export function buildDroneField(look, { seasonal = null } = {}) {
  const { colors, drones, scan, roughness, metalness } = look;
  // No lights material: this zone's bloom lights are the scans and the logo's star.
  const opaque = new THREE.MeshStandardMaterial({ vertexColors: true, roughness, metalness });
  opaque.name = 'drone-field-opaque';
  const scanMaterial = new THREE.MeshStandardMaterial({
    color: colors.scan,
    emissive: colors.scan,
    emissiveIntensity: 0,
    transparent: true,
    opacity: scan.opacity,
    depthWrite: false,
    side: THREE.DoubleSide,
  });
  scanMaterial.name = 'drone-field-scans';

  const group = new THREE.Group();
  group.name = 'drone-field';
  group.add(...buildMast(look, opaque));

  const scanGeometry = new THREE.PlaneGeometry(scan.width, scan.length);
  scanGeometry.rotateX(-Math.PI / 2);
  const parts = {
    bodies: instanced('drone-bodies', droneGeometry(look), opaque, drones.length),
    rotors: instanced('drone-rotors', rotorGeometry(look), opaque, 4 * drones.length),
    scans: instanced('drone-scans', scanGeometry, scanMaterial, drones.length),
  };
  group.add(parts.bodies, parts.rotors, parts.scans);
  // The season hangs a wrapped present under each drone: boxes in the cycling colours, a gold ribbon
  // cross over them. Both are moving instances, kept out of the material merge like the drones.
  if (seasonal?.presents) {
    const { size, colors: giftColors, ribbon } = seasonal.presents;
    const box = new THREE.BoxGeometry(size, size, size);
    const giftMaterial = new THREE.MeshStandardMaterial({ roughness, metalness });
    giftMaterial.name = 'christmas-presents';
    parts.presents = instanced('christmas-presents', box, giftMaterial, drones.length);
    const ribbonMaterial = new THREE.MeshStandardMaterial({ color: ribbon, roughness, metalness });
    ribbonMaterial.name = 'christmas-present-ribbons';
    parts.ribbons = instanced('christmas-present-ribbons', ribbonGeometry().scale(size, size, size), ribbonMaterial, drones.length);
    const tint = new THREE.Color();
    drones.forEach((_, i) => parts.presents.setColorAt(i, tint.set(giftColors[i % giftColors.length])));
    group.add(parts.presents, parts.ribbons);
  }
  // A still frame looks right before the first update.
  placeDrones(parts, look, 0, seasonal?.presents?.drop);

  group.userData.lightMaterials = [scanMaterial];
  return group;
}

// A flat rectangle in the panel's frame, facing +Z at height z, painted one color, non-indexed.
function quad(width, height, x, y, z, color) {
  const geometry = new THREE.PlaneGeometry(width, height).toNonIndexed();
  geometry.translate(x, y, z);
  return paint(geometry, color);
}

// The solar panel without its logo, in the panel's frame: a silver frame box, a light gutter
// backing with columns x rows dark blue cells in front of it, and the cream strip along the
// bottom that the logo stands on. One vertex-colored geometry (one draw call with the logo).
function panelGeometry(look) {
  const { panel, logo } = look;
  const { width, height, thickness, frame, cells, colors } = panel;
  const face = thickness / 2;
  const box = paint(new THREE.BoxGeometry(width, height, thickness).toNonIndexed(), colors.frame);
  const stripY = -height / 2 + frame + logo.strip.height / 2;
  const strip = quad(width - 2 * frame, logo.strip.height, 0, stripY, face + INK_GAP, logo.strip.color);
  const cellsWidth = width - 2 * frame;
  const cellsHeight = height - 3 * frame - logo.strip.height;
  const cellsY = height / 2 - frame - cellsHeight / 2;
  const parts = [box, strip, quad(cellsWidth, cellsHeight, 0, cellsY, face + INK_GAP, colors.gutter)];
  const pitchX = cellsWidth / cells.columns;
  const pitchY = cellsHeight / cells.rows;
  for (let column = 0; column < cells.columns; column += 1) {
    for (let row = 0; row < cells.rows; row += 1) {
      const x = -cellsWidth / 2 + (column + 0.5) * pitchX;
      const y = cellsY - cellsHeight / 2 + (row + 0.5) * pitchY;
      parts.push(quad(pitchX - cells.gutter, pitchY - cells.gutter, x, y, face + 2 * INK_GAP, colors.cell));
    }
  }
  return mergeGeometries(parts, false).applyMatrix4(panelMatrix(look));
}

// Sorts the Lynx logo's shapes: the eye (the largest shape, with its round hole), the star (the
// smallest shape inside the eye's box) and the wordmark (everything right of EYE_SPLIT_X).
function splitLynxShapes(entries) {
  if (entries.length === 0) throw new Error('The Lynx logo has no shapes');
  const largest = entries.reduce((a, b) => (b.area > a.area ? b : a));
  const inside = entries.filter((entry) => entry !== largest && largest.box.containsBox(entry.box));
  if (inside.length === 0) throw new Error('The Lynx logo has no star inside its eye');
  const star = inside.reduce((a, b) => (b.area < a.area ? b : a));
  const eye = entries.filter((entry) => entry !== star && (entry === largest || entry.box.max.x < EYE_SPLIT_X));
  const wordmark = entries.filter((entry) => entry.box.min.x >= EYE_SPLIT_X);
  return { eye, star, wordmark };
}

// A logo geometry moved onto the strip's face, in the landmark's frame.
function onStrip(geometry, look) {
  const { panel, logo } = look;
  const y = -panel.height / 2 + panel.frame + logo.strip.height / 2;
  const z = panel.thickness / 2 + INK_GAP + logo.depth / 2;
  return geometry.translate(0, y, z).applyMatrix4(panelMatrix(look));
}

// Extrudes the logo from its SVG text: the eye and wordmark merged into the panel in ink (still
// one draw call), the star as its own glowing mesh.
function addLogo(landmark, panel, starMaterial, look, text) {
  const { logo } = look;
  const entries = svgShapesFromText(text);
  const { eye, star, wordmark } = splitLynxShapes(entries);
  const box = new THREE.Box2();
  for (const entry of entries) box.union(entry.box);
  const options = { depth: logo.depth, scale: logo.inner / LYNX_WIDTH, center: box.getCenter(new THREE.Vector2()) };

  const ink = onStrip(
    paint(
      extrudeShapes(
        [...eye, ...wordmark].map((entry) => entry.shape),
        options,
      ),
      logo.ink,
    ),
    look,
  );
  const old = panel.geometry;
  panel.geometry = mergeGeometries([old, ink], false);
  old.dispose();
  ink.dispose();

  const starMesh = new THREE.Mesh(onStrip(extrudeShapes([star.shape], options), look), starMaterial);
  starMesh.name = 'mast-star';
  landmark.add(starMesh);
}

// Wires the merged landmark: the solar panel at once, the logo on its strip once its file arrives
// (landmark.userData.ready, which never rejects: on a failed load the strip stays empty and a
// warning is logged), and update(time), which flies the drones, spins the rotors and slides the
// scans from the tank's time only, so they hold still while a video plays.
export function activateDroneField(landmark, look, { fetchText = defaultFetchText, seasonal = null } = {}) {
  const { logo, panel } = look;
  const parts = {
    bodies: landmark.getObjectByName('drone-bodies'),
    rotors: landmark.getObjectByName('drone-rotors'),
    scans: landmark.getObjectByName('drone-scans'),
    presents: landmark.getObjectByName('christmas-presents'),
    ribbons: landmark.getObjectByName('christmas-present-ribbons'),
  };
  const drop = seasonal?.presents?.drop;

  const panelMaterial = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: panel.roughness, metalness: panel.metalness });
  panelMaterial.name = 'drone-field-panel';
  const panelMesh = new THREE.Mesh(panelGeometry(look), panelMaterial);
  panelMesh.name = 'mast-panel';
  landmark.add(panelMesh);

  if (logo.url) {
    const { star } = logo;
    const starMaterial = new THREE.MeshStandardMaterial({ color: star.color, emissive: star.emissive, emissiveIntensity: star.intensity });
    starMaterial.name = 'drone-field-star';
    // It glows from the start and brightens on bloom (bloom-targets.js reads the range).
    starMaterial.userData.bloomRange = { base: star.intensity, peak: star.bloomIntensity };
    // Registered now, before the file arrives, so environment.js hands it to the zone's bloom.
    landmark.userData.lightMaterials = [...(landmark.userData.lightMaterials ?? []), starMaterial];
    landmark.userData.ready = Promise.resolve()
      .then(() => fetchText(logo.url))
      .then((text) => addLogo(landmark, panelMesh, starMaterial, look, text))
      .catch((error) => {
        console.warn('Could not load the Lynx logo; the panel strip stays empty.', error);
      });
  }

  // The season's bulbs along the panel's edge, in the panel's frame moved onto the landmark.
  let string = null;
  if (seasonal?.lights && seasonal.stationLights) {
    string = createLightString(panelEdgePoints(look, seasonal.lights.spacing), seasonal.lights, { halo: false });
    string.group.name = 'christmas-panel-lights';
    landmark.add(string.group);
  }

  return (time) => {
    placeDrones(parts, look, time, drop);
    string?.update(time, false);
  };
}

// Bulb spots about `spacing` apart around the panel's rim, on its face, in the landmark's frame.
function panelEdgePoints(look, spacing) {
  const { width, height, thickness } = look.panel;
  const z = thickness / 2 + INK_GAP;
  const corners = [
    [-width / 2, -height / 2],
    [width / 2, -height / 2],
    [width / 2, height / 2],
    [-width / 2, height / 2],
  ];
  const matrix = panelMatrix(look);
  const points = [];
  corners.forEach(([x0, y0], k) => {
    const [x1, y1] = corners[(k + 1) % corners.length];
    const steps = Math.max(1, Math.round(Math.hypot(x1 - x0, y1 - y0) / spacing));
    for (let n = 0; n < steps; n += 1) {
      const t = n / steps;
      points.push(new THREE.Vector3(x0 + (x1 - x0) * t, y0 + (y1 - y0) * t, z).applyMatrix4(matrix));
    }
  });
  return points;
}
