import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { namedPart, paint, createZoneMaterials } from './part-helpers.js';
import { buildSign, activateSign } from './zone-sign.js';
import { SIGN_COPY, SEASON_COPY } from '../ui/copy.js';

// Zone 3 (Insyders, the in-house agency; built as learning and sharing at a field day): the CC0 open barn
// (placed by zone-dressing.js's placeZoneModel()) serves as a classroom, with a chalkboard at its
// back wall and four benches facing it, built here; three trial plots at three growth stages lie
// east of its open side (planted by zone-fields.js from look.crops), each with a colored signpost.
// The classroom is built in the barn's own frame (open side +Z, back wall -Z) inside a group
// turned by look.model.yaw; mergeByMaterial() bakes that turn in. The signs stand in the zone's
// frame, and so does the Flagship University neon sign on the barn's ridge (Plan 4h,
// zone-sign.js), lit by activateFieldSchool(). Colors, main dimensions and collider sizes:
// config.zoneModels['field-school'].

// Secondary shape constants (ruling P10).
const LEG = 0.1;
const BENCH_LEG_INSET = 0.15;
const SIGN_DEPTH = 0.06;
// The chalk marks, like lines of writing: each line's width, left aligned on the board.
const CHALK_WIDTHS = [1.8, 1.2, 1.5, 0.6, 1.0];
const CHALK = { height: 0.05, depth: 0.01, margin: 0.35 };

// A box of the given size with its center at (x, y, z).
function boxAt(width, height, depth, x, y, z) {
  const box = new THREE.BoxGeometry(width, height, depth);
  box.translate(x, y, z);
  return box;
}

// The plane of the chalkboard in the barn's frame: just inside the back wall.
function boardZ({ model, chalkboard }) {
  return -model.length / 2 + model.wall + chalkboard.inset;
}

// The season's chalk lettering: a transparent plane over the board with the text painted in
// chalk on a canvas. Null when there is no document (node): the chalk marks stay then.
function buildChalkText(look, doc, text) {
  if (!doc) return null;
  const { width, height, bottomY, depth } = look.chalkboard;
  const canvas = doc.createElement('canvas');
  canvas.width = 1024;
  canvas.height = 512;
  const context = canvas.getContext('2d');
  context.clearRect(0, 0, canvas.width, canvas.height);
  context.font = 'italic 700 150px "Bradley Hand", "Segoe Script", cursive';
  context.textAlign = 'center';
  context.textBaseline = 'middle';
  context.fillStyle = '#f4f1e8';
  context.shadowColor = 'rgba(244,241,232,0.55)';
  context.shadowBlur = 6;
  context.fillText(text, canvas.width / 2, canvas.height / 2, canvas.width - 80);
  const texture = new THREE.CanvasTexture(canvas);
  texture.colorSpace = THREE.SRGBColorSpace;
  const material = new THREE.MeshBasicMaterial({ map: texture, transparent: true, alphaTest: 0.02, depthWrite: false });
  const mesh = new THREE.Mesh(new THREE.PlaneGeometry(width * 0.9, (width * 0.9) / 2), material);
  mesh.name = 'school-chalk-text';
  mesh.position.set(0, bottomY + height / 2, boardZ(look) + depth / 2 + CHALK.depth);
  return mesh;
}

// Stockings along the open front's top beam, in the barn's frame: a leg, a foot and a white cuff
// each, one mesh with the colours baked in.
function buildStockings(look, stockings, material) {
  const { model } = look;
  const { count, height, colors, cuff } = stockings;
  const legW = height * 0.3;
  const legH = height * 0.75;
  const footH = height * 0.25;
  const cuffH = height * 0.14;
  const beamY = model.eave - 0.25;
  const z = model.length / 2 - model.wall / 2;
  const span = model.width - 2 * model.wall - 2;
  const geometries = [];
  for (let i = 0; i < count; i += 1) {
    const x = count === 1 ? 0 : -span / 2 + (i * span) / (count - 1);
    const top = beamY - cuffH / 2;
    const color = colors[i % colors.length];
    geometries.push(paint(boxAt(legW, legH, legW, x, top - legH / 2, z), color));
    geometries.push(paint(boxAt(legW * 1.8, footH, legW, x + legW * 0.4, top - legH - footH / 2 + 0.02, z), color));
    geometries.push(paint(boxAt(legW * 1.25, cuffH, legW * 1.25, x, beamY, z), cuff));
  }
  const mesh = new THREE.Mesh(mergeGeometries(geometries, false), material);
  mesh.name = 'christmas-stockings';
  return mesh;
}

function buildChalkboard(look, materials, { doc = null, seasonal = null } = {}) {
  const { chalkboard, colors } = look;
  const { width, height, bottomY, frame, depth } = chalkboard;
  const z = boardZ(look);
  const y = bottomY + height / 2;
  const board = namedPart('school-chalkboard', boxAt(width, height, depth, 0, y, z), colors.board, materials.lights);
  const bars = [
    boxAt(width + 2 * frame, frame, depth, 0, bottomY + height + frame / 2, z),
    boxAt(width + 2 * frame, frame, depth, 0, bottomY - frame / 2, z),
    boxAt(frame, height, depth, -(width + frame) / 2, y, z),
    boxAt(frame, height, depth, (width + frame) / 2, y, z),
  ];
  const legs = [-1, 1].map((side) => boxAt(LEG, bottomY, LEG, (side * (width + frame)) / 2, bottomY / 2, z));
  const frameMesh = namedPart('school-chalkboard-frame', [...bars, ...legs], colors.wood, materials.opaque);
  // The marks, one line each from the top down, on the board's +Z face (toward the benches).
  const lineGap = (height - 2 * CHALK.margin) / Math.max(chalkboard.marks - 1, 1);
  const markZ = z + depth / 2 + CHALK.depth / 2;
  const marks = Array.from({ length: chalkboard.marks }, (_, i) => {
    const markWidth = CHALK_WIDTHS[i % CHALK_WIDTHS.length];
    const x = -width / 2 + CHALK.margin + markWidth / 2;
    return boxAt(markWidth, CHALK.height, CHALK.depth, x, bottomY + height - CHALK.margin - i * lineGap, markZ);
  });
  const text = seasonal ? buildChalkText(look, doc, SEASON_COPY.christmas.chalkboard) : null;
  if (text) return [frameMesh, board, text];
  const chalk = namedPart('school-chalk', marks, colors.chalk, materials.opaque);
  return [frameMesh, board, chalk];
}

function buildBenches(look, material) {
  const { benches, colors } = look;
  const zBoard = boardZ(look);
  const geometries = [];
  for (let row = 0; row < benches.rows; row += 1) {
    const z = zBoard + benches.firstZ + row * benches.rowGap;
    for (let i = 0; i < benches.perRow; i += 1) {
      const x = (i - (benches.perRow - 1) / 2) * benches.gapX;
      geometries.push(boxAt(benches.width, benches.plank, benches.depth, x, benches.seatY, z));
      for (const side of [-1, 1]) {
        const legX = x + side * (benches.width / 2 - BENCH_LEG_INSET);
        geometries.push(boxAt(LEG, benches.seatY, benches.depth, legX, benches.seatY / 2, z));
      }
    }
  }
  return namedPart('school-benches', geometries, colors.bench, material);
}

// One post and one colored board per trial plot, beside the plot's middle row, facing +X (the
// side the players arrive from). In the zone's frame.
function buildSigns(look, material) {
  const { signs, crops, colors } = look;
  const centerZ = (plot) => plot.origin.z + ((plot.rows - 1) * plot.rowGap) / 2;
  const posts = crops.map((plot) => boxAt(signs.post, signs.postHeight, signs.post, signs.x, signs.postHeight / 2, centerZ(plot)));
  const parts = [namedPart('school-signposts', posts, colors.post, material)];
  crops.forEach((plot, i) => {
    const board = boxAt(SIGN_DEPTH, signs.height, signs.width, signs.x, signs.postHeight, centerZ(plot));
    parts.push(namedPart(`school-sign-${i + 1}`, board, colors.signs[i], material));
  });
  return parts;
}

// `doc` paints the sign's lettering (none in node: the sign's faces stay plain).
// `seasonal` (config.seasonal, optional) is for the Christmas pieces.
export function buildFieldSchool(look, { doc = globalThis.document, seasonal = null } = {}) {
  const { model } = look;
  const materials = createZoneMaterials('field-school', look);

  const group = new THREE.Group();
  group.name = 'field-school';
  const classroom = new THREE.Group();
  classroom.name = 'school-classroom';
  classroom.position.set(model.x, 0, model.z);
  classroom.rotation.y = model.yaw;
  classroom.add(...buildChalkboard(look, materials, { doc, seasonal }), buildBenches(look, materials.opaque));
  if (seasonal?.stockings) classroom.add(buildStockings(look, seasonal.stockings, materials.opaque));
  group.add(classroom, ...buildSigns(look, materials.opaque), buildSign(look.sign, SIGN_COPY, { doc }));

  group.userData.lightMaterials = [materials.lights];
  return group;
}

// The sign's lights (the chasing bulbs and the flicker), after the merge.
// `seasonal` (optional, config.seasonal): its signBulbs give the chased bulbs their season colours.
export function activateFieldSchool(landmark, look, seasonal = null) {
  const signBulbs = seasonal?.signBulbs;
  return activateSign(landmark, signBulbs ? { ...look.sign, palette: signBulbs } : look.sign);
}

// The open barn as one solid box, from the same numbers as look.model and turned by model.yaw.
// Its open side (the model's own +Z side) has a post in the middle of the opening, so the
// opening is not free at the center: the spec's fallback applies and the whole barn is solid
// (measured 2026-09-30, Task 12 report). The classroom is seen through the open side.
export function fieldSchoolColliders(look) {
  const { x, z, yaw, length, width, height } = look.model;
  return [{ type: 'box', x, z, halfX: width / 2, halfZ: length / 2, yaw, yMin: 0, yMax: height }];
}
