import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';

// The Flagship University sign on the field school's ridge (Plan 4h spec 4.1): a 1960s roadside
// neon sign. From the ridge up: a dark pole, a red band with the band word, a green cloud with the
// top word in script, a dark backing board behind both, and a yellow arrow with chasing bulbs
// hanging under the band's left end. The lettering is painted once at build into two canvas
// textures with a neon tube look; per frame only colors change (neonFrame(), activateSign()).
// The lettering, the arrow and the bulbs are unlit: they are the light. The look:
// config.zoneModels['field-school'].sign; the words: SIGN_COPY.
//
// Everything is built in the sign's own frame (x across the face, the viewer's left at -x, y up,
// z toward the viewer), then the group is turned so its +Z faces the zone's +X.

// Secondary shape constants (ruling P10). The cloud: its body as a rounded base under a row of
// overlapping oval lobes, as shares of the painted area; how much wider than their share each
// lobe is, so neighbours overlap. The band's corner radius as a share of its height. The text's
// halo tube as a multiple of the core width, the border as one core width.
const CLOUD_LOBE_HEIGHT = 0.4;
const CLOUD_LOBE_WIDEN = 1.08;
const CLOUD_CORNER = 0.3;
// How far below the canvas middle the cloud's word sits, as a share of the painted height, so it
// rests in the cloud's body rather than in the lobes.
const CLOUD_TEXT_DROP = 0.06;
const BAND_CORNER = 0.25;
const HALO_TUBE = 3;
const BULB_SEGMENTS = { width: 12, height: 8 };

// The sign's shape as one path: a rounded rectangle, or the cloud (a rounded base and `lobes`
// ovals over it). Drawn as subpaths of one path so a fill covers their union.
function shapePath(context, x0, y0, x1, y1, lobes) {
  const width = x1 - x0;
  const height = y1 - y0;
  // Browsers without roundRect (Firefox before 112, Safari before 16) get square corners.
  const rounded = (x, y, w, h, r) => (typeof context.roundRect === 'function' ? context.roundRect(x, y, w, h, r) : context.rect(x, y, w, h));
  context.beginPath();
  if (lobes <= 0) {
    rounded(x0, y0, width, height, height * BAND_CORNER);
    return;
  }
  const lobeY = height * CLOUD_LOBE_HEIGHT;
  rounded(x0, y0 + lobeY, width, height - lobeY, height * CLOUD_CORNER);
  const lobeX = Math.min((width / (2 * lobes)) * CLOUD_LOBE_WIDEN, width / 2);
  const step = lobes > 1 ? (width - 2 * lobeX) / (lobes - 1) : 0;
  for (let i = 0; i < lobes; i += 1) {
    const cx = lobes > 1 ? x0 + lobeX + i * step : x0 + width / 2;
    context.moveTo(cx + lobeX, y0 + lobeY);
    context.ellipse(cx, y0 + lobeY, lobeX, lobeY, 0, 0, Math.PI * 2);
  }
}

// Paints one face of lettering: on a transparent canvas, the shape filled dark with a neon border
// glowing in the halo color, then the text centered, stroked wide in the halo color with the glow
// and filled on top in the bright core color. Returns the canvas, or null when the document gives
// no 2D context.
export function paintNeonText(doc, { text, font, fill, core, halo, border, haloBlur, coreWidth, canvasWidth, canvasHeight, letterSpacing = 0, lobes = 0 }) {
  const canvas = doc.createElement('canvas');
  canvas.width = canvasWidth;
  canvas.height = canvasHeight;
  const context = canvas.getContext('2d');
  if (!context) return null;
  // The glow needs room inside the canvas: the shape is inset by the blur on every side.
  const pad = haloBlur;
  context.clearRect(0, 0, canvasWidth, canvasHeight);
  context.lineJoin = 'round';

  // The border, glowing, then the dark fill over its inner half (and over the lobes' inner arcs).
  shapePath(context, pad, pad, canvasWidth - pad, canvasHeight - pad, lobes);
  context.shadowColor = halo;
  context.shadowBlur = haloBlur;
  context.strokeStyle = border;
  context.lineWidth = 2 * coreWidth;
  context.stroke();
  context.shadowBlur = 0;
  context.fillStyle = fill;
  context.fill();

  // The lettering: the halo tube with its glow, then the bright core.
  const x = canvasWidth / 2;
  const y = canvasHeight / 2 + (lobes > 0 ? (canvasHeight - 2 * pad) * CLOUD_TEXT_DROP : 0);
  const maxWidth = canvasWidth - 4 * pad;
  context.font = font;
  context.letterSpacing = `${letterSpacing}px`;
  context.textAlign = 'center';
  context.textBaseline = 'middle';
  context.shadowColor = halo;
  context.shadowBlur = haloBlur;
  context.strokeStyle = halo;
  context.lineWidth = HALO_TUBE * coreWidth;
  context.strokeText(text, x, y, maxWidth);
  context.shadowBlur = 0;
  context.fillStyle = core;
  context.fillText(text, x, y, maxWidth);
  return canvas;
}

// One lettering face: a plane with the painted canvas, or a plain plane in the face's fill color
// without a document. Kept out of the landmark's merge (userData.moving) so the activate hook
// finds it by name.
function buildFace(name, face, text, doc) {
  const canvas = doc ? paintNeonText(doc, { ...face, text }) : null;
  const material = new THREE.MeshBasicMaterial({ transparent: true, alphaTest: 0.02, side: THREE.FrontSide });
  if (canvas) {
    material.map = new THREE.CanvasTexture(canvas);
    material.map.colorSpace = THREE.SRGBColorSpace;
  } else {
    material.color.set(face.fill);
  }
  material.name = name;
  const mesh = new THREE.Mesh(new THREE.PlaneGeometry(face.width, face.height), material);
  mesh.name = name;
  mesh.userData.moving = true;
  return mesh;
}

function standardBox(name, width, height, depth, color) {
  const material = new THREE.MeshStandardMaterial({ color });
  material.name = name;
  const mesh = new THREE.Mesh(new THREE.BoxGeometry(width, height, depth), material);
  mesh.name = name;
  return mesh;
}

// The arrow: a shaft hanging from `top` and a head of two angled bars meeting at the shaft's
// bottom, pointing down.
function buildArrow({ arrow }, top, z) {
  const tipY = top - arrow.length;
  const shaft = new THREE.BoxGeometry(arrow.shaft, arrow.length, arrow.shaft);
  shaft.translate(arrow.x, top - arrow.length / 2, z);
  const arms = [1, -1].map((side) => {
    const arm = new THREE.BoxGeometry(arrow.shaft, arrow.head, arrow.shaft);
    // Its bottom end at the tip, then turned about the tip so it rises outward to the side.
    arm.translate(0, arrow.head / 2, 0);
    arm.rotateZ((side * Math.PI) / 4);
    arm.translate(arrow.x, tipY, z);
    return arm;
  });
  const material = new THREE.MeshBasicMaterial({ color: arrow.color });
  material.name = 'sign-arrow';
  const mesh = new THREE.Mesh(mergeGeometries([shaft, ...arms], false), material);
  mesh.name = 'sign-arrow';
  mesh.userData.moving = true;
  return mesh;
}

// The bulbs, evenly down the shaft's front from top to bottom, dark until activateSign() lights them.
function buildBulbs({ arrow, bulbs }, top, z) {
  const material = new THREE.MeshBasicMaterial({ color: 0xffffff });
  material.name = 'sign-bulbs';
  const mesh = new THREE.InstancedMesh(new THREE.SphereGeometry(bulbs.radius, BULB_SEGMENTS.width, BULB_SEGMENTS.height), material, bulbs.count);
  mesh.name = 'sign-bulbs';
  const matrix = new THREE.Matrix4();
  const off = new THREE.Color(bulbs.off);
  for (let i = 0; i < bulbs.count; i += 1) {
    matrix.makeTranslation(arrow.x, top - ((i + 0.5) * arrow.length) / bulbs.count, z + arrow.shaft / 2);
    mesh.setMatrixAt(i, matrix);
    mesh.setColorAt(i, off);
  }
  return mesh;
}

// The whole sign as a group named school-sign at (x, baseY, z) in the zone's frame, its face
// toward +X. `words` is { top, band } from SIGN_COPY; `doc` paints the lettering (none in node).
export function buildSign(sign, words, { doc } = {}) {
  const { pole, backing, band, cloud, faceOffset } = sign;
  const group = new THREE.Group();
  group.name = 'school-sign';
  group.position.set(sign.x, sign.baseY, sign.z);
  group.rotation.y = Math.PI / 2;

  const poleMesh = standardBox('sign-pole', pole.size, pole.height, pole.size, pole.color);
  poleMesh.position.set(0, pole.height / 2, -backing.depth / 2);

  const faces = band.height + cloud.height;
  const backingMesh = standardBox(
    'sign-backing',
    Math.max(band.width, cloud.width) + 2 * backing.margin,
    faces + 2 * backing.margin,
    backing.depth,
    backing.color,
  );
  backingMesh.position.set(0, pole.height + faces / 2, -backing.depth / 2);

  const bandMesh = buildFace('sign-band', band, words.band, doc);
  bandMesh.position.set(0, pole.height + band.height / 2, faceOffset);
  const cloudMesh = buildFace('sign-cloud', cloud, words.top, doc);
  cloudMesh.position.set(0, pole.height + band.height + cloud.height / 2, faceOffset);

  group.add(poleMesh, backingMesh, bandMesh, cloudMesh, buildArrow(sign, pole.height, faceOffset), buildBulbs(sign, pole.height, faceOffset));
  return group;
}

// The sign's lights at `time` (the tank's seconds), from the numbers alone so every browser and
// the tests see the same frame: each word dips to flicker.dim for flicker.dipSec once a period;
// one bulb is lit, stepping down the shaft every chase.stepSec, the one before it half lit.
export function neonFrame(time, { flicker, chase, bulbs }) {
  const dip = (period) => (time % period < flicker.dipSec ? flicker.dim : 1);
  const lit = Math.floor(time / chase.stepSec) % bulbs.count;
  const before = (lit - 1 + bulbs.count) % bulbs.count;
  return {
    cloud: dip(flicker.cloudPeriodSec),
    band: dip(flicker.bandPeriodSec),
    bulbs: Array.from({ length: bulbs.count }, (_, i) => (i === lit ? 1 : i === before ? 0.5 : 0)),
  };
}

// Finds the sign's lit parts under `landmark` (after the merge) and returns update(time), which
// sets the words' brightness and the bulbs' colors from neonFrame(). Null when a part is missing.
export function activateSign(landmark, sign) {
  const cloud = landmark.getObjectByName('sign-cloud');
  const band = landmark.getObjectByName('sign-band');
  const bulbs = landmark.getObjectByName('sign-bulbs');
  if (!cloud || !band || !bulbs) return null;
  // Seasonal bulbs (Christmas plan): when the caller gives sign.palette, bulb i lights in
  // palette[i % length]; without one every bulb lights in sign.bulbs.on.
  const palette = (sign.palette ?? [sign.bulbs.on]).map((hex) => new THREE.Color(hex));
  const off = new THREE.Color(sign.bulbs.off);
  const color = new THREE.Color();
  // The faces' own colour (white under a texture, the fill without one) scaled by the frame's value.
  const cloudBase = cloud.material.color.clone();
  const bandBase = band.material.color.clone();
  return (time) => {
    const frame = neonFrame(time, sign);
    cloud.material.color.copy(cloudBase).multiplyScalar(frame.cloud);
    band.material.color.copy(bandBase).multiplyScalar(frame.band);
    frame.bulbs.forEach((value, i) => bulbs.setColorAt(i, color.copy(off).lerp(palette[i % palette.length], value)));
    bulbs.instanceColor.needsUpdate = true;
  };
}
