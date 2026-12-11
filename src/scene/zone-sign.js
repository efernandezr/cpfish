import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';

// The Insyders sign on the field school's ridge (Plan 4h spec 4.1, the Insyders logo since
// 2026-12-11): a 1960s roadside neon sign. From the ridge up: a dark pole, a dark backing board,
// one rounded navy panel with a glowing border and the Insyders wordmark as a neon tube, and a
// yellow arrow with chasing bulbs hanging under the panel's left end. The panel is painted once
// into a canvas texture; the logo is drawn into it when its image loads (the frame shows until
// then). Per frame only colors change (neonFrame(), activateSign()). The panel, the arrow and the
// bulbs are unlit: they are the light. The look: config.zoneModels['field-school'].sign.
//
// Everything is built in the sign's own frame (x across the face, the viewer's left at -x, y up,
// z toward the viewer), then the group is turned so its +Z faces the zone's +X.

// Secondary shape constants (ruling P10): the panel's corner radius as a share of its painted
// height, the bulbs' sphere segments.
const PANEL_CORNER = 0.18;
const BULB_SEGMENTS = { width: 12, height: 8 };

// The panel's height in the scene, from its canvas's shape.
export function panelHeight(panel) {
  return (panel.width * panel.canvasHeight) / panel.canvasWidth;
}

function layer(doc, width, height) {
  const canvas = doc.createElement('canvas');
  canvas.width = width;
  canvas.height = height;
  return canvas;
}

// A copy of `mask` (a canvas) in one flat color, keeping its alpha.
function tinted(doc, mask, color) {
  const canvas = layer(doc, mask.width, mask.height);
  const context = canvas.getContext('2d');
  context.drawImage(mask, 0, 0);
  context.globalCompositeOperation = 'source-in';
  context.fillStyle = color;
  context.fillRect(0, 0, canvas.width, canvas.height);
  return canvas;
}

// `mask` thinned by `inset` pixels on every side: the mask kept only where it also covers its
// eight neighbours `inset` away. This is the neon tube's bright core inside the colored glass.
function eroded(doc, mask, inset) {
  const canvas = layer(doc, mask.width, mask.height);
  const context = canvas.getContext('2d');
  context.drawImage(mask, 0, 0);
  context.globalCompositeOperation = 'destination-in';
  const diagonal = inset * Math.SQRT1_2;
  const offsets = [[inset, 0], [-inset, 0], [0, inset], [0, -inset], [diagonal, diagonal], [-diagonal, diagonal], [diagonal, -diagonal], [-diagonal, -diagonal]];
  for (const [dx, dy] of offsets) context.drawImage(mask, dx, dy);
  return canvas;
}

// Paints the panel's frame on a transparent canvas: a rounded rectangle inset by the blur (the
// glow needs room), its border glowing in the halo color, the dark fill over the border's inner
// half. Returns the canvas, or null when the document gives no 2D context.
export function paintNeonPanel(doc, { fill, border, borderWidth, halo, haloBlur, canvasWidth, canvasHeight }) {
  const canvas = layer(doc, canvasWidth, canvasHeight);
  const context = canvas.getContext('2d');
  if (!context) return null;
  const pad = haloBlur;
  const width = canvasWidth - 2 * pad;
  const height = canvasHeight - 2 * pad;
  context.clearRect(0, 0, canvasWidth, canvasHeight);
  context.beginPath();
  // Browsers without roundRect (Firefox before 112, Safari before 16) get square corners.
  if (typeof context.roundRect === 'function') context.roundRect(pad, pad, width, height, height * PANEL_CORNER);
  else context.rect(pad, pad, width, height);
  context.shadowColor = halo;
  context.shadowBlur = haloBlur;
  context.strokeStyle = border;
  context.lineWidth = borderWidth;
  context.stroke();
  context.shadowBlur = 0;
  context.fillStyle = fill;
  context.fill();
  return canvas;
}

// Draws the logo (a white wordmark on transparency) centered on the panel's canvas as a neon
// tube: the glow (the logo in the halo color with a blur, twice for strength), the colored tube
// (the logo in the tube color) and the bright core (the logo thinned by coreInset, in the core
// color). The logo takes logoShare of the canvas's width.
export function paintNeonLogo(doc, canvas, image, { logoShare, halo, haloBlur, tube, core, coreInset }) {
  const context = canvas.getContext('2d');
  const width = canvas.width * logoShare;
  const height = (width * image.height) / image.width;
  const mask = layer(doc, canvas.width, canvas.height);
  mask.getContext('2d').drawImage(image, (canvas.width - width) / 2, (canvas.height - height) / 2, width, height);
  const glow = tinted(doc, mask, halo);
  context.shadowColor = halo;
  context.shadowBlur = haloBlur;
  context.drawImage(glow, 0, 0);
  context.drawImage(glow, 0, 0);
  context.shadowBlur = 0;
  context.drawImage(tinted(doc, mask, tube), 0, 0);
  context.drawImage(tinted(doc, eroded(doc, mask, coreInset), core), 0, 0);
  return canvas;
}

// Loads an image through the document: resolves with the element once it has loaded.
function documentImage(doc, url) {
  return new Promise((resolve, reject) => {
    const image = doc.createElement('img');
    image.onload = () => resolve(image);
    image.onerror = () => reject(new Error(`could not load ${url}`));
    image.src = url;
  });
}

// The panel: a plane with the painted frame, the logo drawn in when `loadImage(panel.logo)`
// resolves; a plain plane in the panel's fill color without a document. Kept out of the
// landmark's merge (userData.moving) so the activate hook finds it by name. Returns { mesh,
// ready }, ready a promise that settles once the logo is in (or failed to load).
function buildPanel(panel, doc, loadImage) {
  const canvas = doc ? paintNeonPanel(doc, panel) : null;
  const material = new THREE.MeshBasicMaterial({ transparent: true, alphaTest: 0.02, side: THREE.FrontSide });
  material.name = 'sign-panel';
  const mesh = new THREE.Mesh(new THREE.PlaneGeometry(panel.width, panelHeight(panel)), material);
  mesh.name = 'sign-panel';
  mesh.userData.moving = true;
  if (!canvas) {
    material.color.set(panel.fill);
    return { mesh, ready: Promise.resolve() };
  }
  const texture = new THREE.CanvasTexture(canvas);
  texture.colorSpace = THREE.SRGBColorSpace;
  material.map = texture;
  const ready = (loadImage ?? ((url) => documentImage(doc, url)))(panel.logo)
    .then((image) => {
      paintNeonLogo(doc, canvas, image, panel);
      texture.needsUpdate = true;
    })
    .catch((error) => console.warn('zone-sign: the logo did not load, the panel stays empty', error));
  return { mesh, ready };
}

function standardBox(name, width, height, depth, color) {
  const material = new THREE.MeshStandardMaterial({ color });
  material.name = name;
  const mesh = new THREE.Mesh(new THREE.BoxGeometry(width, height, depth), material);
  mesh.name = name;
  return mesh;
}

// The arrow: a shaft hanging from `top` (the panel's bottom) and a head of two angled bars meeting at the shaft's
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
// toward +X. `doc` paints the panel (none in node); `loadImage(url)` (a promise of an image)
// replaces the document's own image loading, for tests. group.userData.ready settles once the
// logo is painted in.
export function buildSign(sign, { doc, loadImage } = {}) {
  const { pole, backing, panel, faceOffset } = sign;
  const group = new THREE.Group();
  group.name = 'school-sign';
  group.position.set(sign.x, sign.baseY, sign.z);
  group.rotation.y = Math.PI / 2;

  const poleMesh = standardBox('sign-pole', pole.size, pole.height, pole.size, pole.color);
  poleMesh.position.set(0, pole.height / 2, -backing.depth / 2);

  const height = panelHeight(panel);
  const backingMesh = standardBox('sign-backing', panel.width + 2 * backing.margin, height + 2 * backing.margin, backing.depth, backing.color);
  backingMesh.position.set(0, pole.height + height / 2, -backing.depth / 2);

  const { mesh: panelMesh, ready } = buildPanel(panel, doc, loadImage);
  panelMesh.position.set(0, pole.height + height / 2, faceOffset);

  group.add(poleMesh, backingMesh, panelMesh, buildArrow(sign, pole.height, faceOffset), buildBulbs(sign, pole.height, faceOffset));
  group.userData.ready = ready;
  return group;
}

// The sign's lights at `time` (the tank's seconds), from the numbers alone so every browser and
// the tests see the same frame: the panel dips to flicker.dim for flicker.dipSec once a period;
// one bulb is lit, stepping down the shaft every chase.stepSec, the one before it half lit.
export function neonFrame(time, { flicker, chase, bulbs }) {
  const lit = Math.floor(time / chase.stepSec) % bulbs.count;
  const before = (lit - 1 + bulbs.count) % bulbs.count;
  return {
    panel: time % flicker.periodSec < flicker.dipSec ? flicker.dim : 1,
    bulbs: Array.from({ length: bulbs.count }, (_, i) => (i === lit ? 1 : i === before ? 0.5 : 0)),
  };
}

// Finds the sign's lit parts under `landmark` (after the merge) and returns update(time), which
// sets the panel's brightness and the bulbs' colors from neonFrame(). Null when a part is missing.
export function activateSign(landmark, sign) {
  const panel = landmark.getObjectByName('sign-panel');
  const bulbs = landmark.getObjectByName('sign-bulbs');
  if (!panel || !bulbs) return null;
  // Seasonal bulbs (Christmas plan): when the caller gives sign.palette, bulb i lights in
  // palette[i % length]; without one every bulb lights in sign.bulbs.on.
  const palette = (sign.palette ?? [sign.bulbs.on]).map((hex) => new THREE.Color(hex));
  const off = new THREE.Color(sign.bulbs.off);
  const color = new THREE.Color();
  // The panel's own colour (white under a texture, the fill without one) scaled by the frame's value.
  const panelBase = panel.material.color.clone();
  return (time) => {
    const frame = neonFrame(time, sign);
    panel.material.color.copy(panelBase).multiplyScalar(frame.panel);
    frame.bulbs.forEach((value, i) => bulbs.setColorAt(i, color.copy(off).lerp(palette[i % palette.length], value)));
    bulbs.instanceColor.needsUpdate = true;
  };
}
