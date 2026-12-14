import * as THREE from 'three';
import { mulberry32 } from '../game/scatter.js';
import { boardYaw } from '../game/thank-board.js';

// The thank-you corkboard (spec 2026-12-14, look A): two posts, a cork face in a wooden frame, paper
// slips pinned at small angles and a plank on top with the word painted on a canvas texture. Built in
// the board's own frame (x across, y up from the floor, front toward +z), then the group is turned so
// its front faces cfg.faces. The word comes in as a parameter (this module draws only); relabel()
// repaints it when the language changes. Look: config.thankBoard.

function paintPlank(canvas, plank, colors, word) {
  const context = canvas.getContext('2d');
  if (!context) return;
  context.clearRect(0, 0, canvas.width, canvas.height);
  context.fillStyle = `#${colors.plank.toString(16).padStart(6, '0')}`;
  context.fillRect(0, 0, canvas.width, canvas.height);
  context.fillStyle = colors.text;
  context.font = `bold ${plank.fontSize}px ${plank.font}`;
  context.textAlign = 'center';
  context.textBaseline = 'middle';
  context.fillText(word, canvas.width / 2, canvas.height / 2, canvas.width * 0.9);
}

// Returns { group, collider, relabel(word) }. The group's origin is on the floor at cfg.position.
export function createThankYouBoard(cfg, word, { doc = globalThis.document, floorY = 0 } = {}) {
  const { size, slips, plank, colors } = cfg;
  const group = new THREE.Group();
  const matte = (color) => new THREE.MeshStandardMaterial({ color, roughness: 0.9, metalness: 0 });
  const add = (geometry, material, x, y, z) => {
    const mesh = new THREE.Mesh(geometry, material);
    mesh.position.set(x, y, z);
    group.add(mesh);
    return mesh;
  };

  const half = size.width / 2;
  const plankBottom = size.height - size.plankHeight;
  const frameTop = plankBottom;
  const frameBottom = size.faceBottom;
  const faceHeight = frameTop - frameBottom;
  const faceCenterY = frameBottom + faceHeight / 2;
  const innerWidth = size.width - 2 * size.frame;
  const innerHeight = faceHeight - 2 * size.frame;

  // Posts
  const postMaterial = matte(colors.posts);
  const postOffset = half - size.postWidth / 2 - 0.1;
  for (const side of [-1, 1]) {
    add(new THREE.BoxGeometry(size.postWidth, size.postHeight, size.postWidth), postMaterial, side * postOffset, size.postHeight / 2, 0);
  }

  // Frame: four bars around the face
  const frameMaterial = matte(colors.frame);
  add(new THREE.BoxGeometry(size.width, size.frame, size.depth), frameMaterial, 0, frameTop - size.frame / 2, 0);
  add(new THREE.BoxGeometry(size.width, size.frame, size.depth), frameMaterial, 0, frameBottom + size.frame / 2, 0);
  for (const side of [-1, 1]) {
    add(new THREE.BoxGeometry(size.frame, innerHeight, size.depth), frameMaterial, side * (half - size.frame / 2), faceCenterY, 0);
  }

  // Cork face
  add(new THREE.BoxGeometry(innerWidth, innerHeight, size.faceDepth), matte(colors.cork), 0, faceCenterY, 0);

  // Slips: a seeded grid of cells, each slip jittered and tilted a little
  const rng = mulberry32(slips.seed);
  const columns = Math.ceil(Math.sqrt((slips.count * innerWidth) / innerHeight));
  const rows = Math.ceil(slips.count / columns);
  const cellWidth = innerWidth / columns;
  const cellHeight = innerHeight / rows;
  const slipGeometry = new THREE.BoxGeometry(slips.width, slips.height, 0.02);
  const slipMaterials = colors.slips.map((color) => matte(color));
  for (let i = 0; i < slips.count; i += 1) {
    const column = i % columns;
    const row = Math.floor(i / columns);
    const x = -innerWidth / 2 + cellWidth * (column + 0.5) + (rng() - 0.5) * Math.max(cellWidth - slips.width, 0);
    const y = faceCenterY + innerHeight / 2 - cellHeight * (row + 0.5) + (rng() - 0.5) * Math.max(cellHeight - slips.height, 0);
    const slip = add(slipGeometry, slipMaterials[Math.floor(rng() * slipMaterials.length)], x, y, size.faceDepth / 2 + slips.lift + i * 0.001);
    slip.rotation.z = (rng() * 2 - 1) * slips.maxTilt;
  }

  // Plank on top, with the word
  // Without a document (the node tests) the plank stays plain wood.
  const canvas = doc ? doc.createElement('canvas') : null;
  let texture = null;
  if (canvas) {
    canvas.width = plank.canvasWidth;
    canvas.height = plank.canvasHeight;
    paintPlank(canvas, plank, colors, word);
    texture = new THREE.CanvasTexture(canvas);
    texture.colorSpace = THREE.SRGBColorSpace;
  }
  const plankWidth = size.width + 2 * size.plankOverhang;
  const plankMesh = add(
    new THREE.BoxGeometry(plankWidth, size.plankHeight, size.depth),
    [frameMaterial, frameMaterial, frameMaterial, frameMaterial, new THREE.MeshStandardMaterial({ map: texture, color: texture ? 0xffffff : colors.plank, roughness: 0.9 }), frameMaterial],
    0,
    plankBottom + size.plankHeight / 2,
    0,
  );
  plankMesh.name = 'thank-you-plank';
  // The first paint can come before Rubik has loaded: paint the current word again once fonts are ready.
  let currentWord = word;
  const fonts = doc?.fonts;
  if (canvas && fonts?.ready?.then) {
    fonts.ready.then(() => {
      paintPlank(canvas, plank, colors, currentWord);
      texture.needsUpdate = true;
    });
  }

  group.position.set(cfg.position.x, floorY, cfg.position.z);
  group.rotation.y = boardYaw(cfg.position, cfg.faces);

  const collider = {
    type: 'box',
    x: cfg.position.x,
    z: cfg.position.z,
    halfX: (size.width + 2 * size.plankOverhang) / 2,
    halfZ: size.depth / 2,
    yaw: group.rotation.y,
    yMin: floorY,
    yMax: floorY + size.height,
  };

  return {
    group,
    collider,
    relabel(next) {
      currentWord = next;
      if (!canvas) return;
      paintPlank(canvas, plank, colors, next);
      texture.needsUpdate = true;
    },
  };
}
