import * as THREE from 'three';
import { frameCount, frameAt, flickerOn, frameSource } from '../game/projector-frames.js';
import { hexColor } from '../game/math.js';

// The projector screen of zone 5 (Plan 4 spec 5): the screen on the billboard's face showing one
// canvas (projector.frameWidth by frameHeight, 512 by 288) redrawn at each frame change and
// magnified with nearest-pixel filtering (the pixelated look Enrique asked for), two reels turning on the projector (one
// InstancedMesh) and the light cone from the lens to the screen (additive, flickering at each
// change). Three draw calls; the projector's box and lens are built with the billboard
// (zone-logo-field.js) and merge with it. The frame timer is pure (src/game/projector-frames.js).
// look: config.zoneModels['logo-field']; projector: config.projector; titleText: copy.js's
// PROJECTOR_TITLE; placeholder(n): copy.js's "Highlight n". load() fetches the leaf and the images
// in order (once); update(time) runs from the landmark's update with the tank's time. Without a
// document (the node tests of the whole tank) the screen stays a plain white plane.
const defaultLoadImage = (url) =>
  new Promise((resolve, reject) => {
    const image = new Image();
    image.onload = () => resolve(image);
    image.onerror = () => reject(new Error(`${url} did not load`));
    image.src = url;
  });

const REEL_SEGMENTS = 20;
const CONE_SEGMENTS = 24;
// The cards' text and the leaf, as shares of the canvas height (ruling P10).
const CARD = { title: 1 / 6, placeholder: 1 / 8, leaf: 0.2, margin: 1 / 14 };

// Where the screen's middle and the lens sit, in the landmark's frame.
export function projectorLayout(look) {
  const { board, projector, screenGap } = look;
  const screen = { x: 0, y: board.bottomY + board.height / 2, z: board.thickness / 2 + screenGap };
  const lensY = projector.lift + projector.box.height / 2;
  const lens = { x: 0, y: lensY, z: projector.z - projector.box.depth / 2 - projector.lens.length };
  return { screen, lens };
}

export function createProjector(look, projector, { titleText, placeholder, doc = globalThis.document, loadImage = defaultLoadImage }) {
  const { board, colors } = look;
  const { frameWidth: width, frameHeight: height } = projector;
  const group = new THREE.Group();
  group.name = 'projector';
  const layout = projectorLayout(look);

  const canvas = doc?.createElement('canvas') ?? null;
  if (canvas) {
    canvas.width = width;
    canvas.height = height;
  }
  const context = canvas?.getContext('2d') ?? null;
  const texture = context ? new THREE.CanvasTexture(canvas) : null;
  if (texture) {
    texture.colorSpace = THREE.SRGBColorSpace;
    texture.magFilter = THREE.NearestFilter;
  }
  const screenMaterial = new THREE.MeshBasicMaterial({ map: texture, toneMapped: false });
  screenMaterial.name = 'projector-screen';
  const screen = new THREE.Mesh(new THREE.PlaneGeometry(board.width, board.height), screenMaterial);
  screen.name = 'projector-screen';
  screen.position.set(layout.screen.x, layout.screen.y, layout.screen.z);

  const { reels } = look.projector;
  const reelGeometry = new THREE.CylinderGeometry(reels.radius, reels.radius, reels.thickness, REEL_SEGMENTS);
  reelGeometry.rotateZ(Math.PI / 2);
  const reelMesh = new THREE.InstancedMesh(reelGeometry, new THREE.MeshStandardMaterial({ color: colors.reel, roughness: 0.5, metalness: 0.3 }), 2);
  reelMesh.name = 'projector-reels';
  const reelY = look.projector.lift + look.projector.box.height + reels.radius;
  const reelZ = [look.projector.z - reels.radius - reels.gap / 2, look.projector.z + reels.radius + reels.gap / 2];

  // The cone: a frustum from the lens (nearRadius) to the screen (half the screen's height).
  const from = new THREE.Vector3(layout.lens.x, layout.lens.y, layout.lens.z);
  const to = new THREE.Vector3(layout.screen.x, layout.screen.y, layout.screen.z);
  const length = from.distanceTo(to);
  const coneGeometry = new THREE.CylinderGeometry(look.projector.cone.nearRadius, board.height / 2, length, CONE_SEGMENTS, 1, true);
  coneGeometry.applyQuaternion(new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, -1, 0), to.clone().sub(from).normalize()));
  coneGeometry.translate((from.x + to.x) / 2, (from.y + to.y) / 2, (from.z + to.z) / 2);
  const coneMaterial = new THREE.MeshBasicMaterial({
    color: colors.cone,
    transparent: true,
    opacity: look.projector.cone.coneOpacity,
    blending: THREE.AdditiveBlending,
    depthWrite: false,
    side: THREE.DoubleSide,
  });
  const cone = new THREE.Mesh(coneGeometry, coneMaterial);
  cone.name = 'projector-cone';
  group.add(screen, reelMesh, cone);

  const loaded = new Map();
  let leaf = null;
  let shown = -1;
  let reducedMotion = false;
  let loading = null;
  const matrix = new THREE.Matrix4();

  function card(lines, sizes) {
    context.fillStyle = hexColor(colors.card);
    context.fillRect(0, 0, width, height);
    context.fillStyle = hexColor(colors.cardText);
    context.textAlign = 'center';
    context.textBaseline = 'middle';
    lines.forEach((text, index) => {
      context.font = `800 ${sizes[index]}px ui-monospace, "SF Mono", Menlo, Consolas, monospace`;
      context.fillText(text, width / 2, height / 2 + (index - (lines.length - 1) / 2) * sizes[0] * 1.2);
    });
  }

  function draw(index) {
    if (!context) return;
    const source = frameSource(index, projector.frames, loaded);
    if (source.kind === 'image') {
      context.drawImage(source.image, 0, 0, width, height);
    } else if (source.kind === 'placeholder') {
      card([placeholder(source.number)], [Math.round(height * CARD.placeholder)]);
    } else {
      card([titleText], [Math.round(height * CARD.title)]);
      if (leaf) {
        const size = height * CARD.leaf;
        const margin = height * CARD.margin;
        context.drawImage(leaf, width - size - margin, height - size - margin, size, size);
      }
    }
    texture.needsUpdate = true;
  }

  function update(time) {
    const index = frameAt(time, frameCount(projector.frames), projector.secondsPerFrame);
    if (index !== shown) {
      shown = index;
      draw(index);
    }
    const flicker = !reducedMotion && flickerOn(time, projector.secondsPerFrame, projector.flickerMs);
    screenMaterial.color.setScalar(flicker ? look.projector.screenDim : 1);
    coneMaterial.opacity = flicker ? look.projector.cone.flickerOpacity : look.projector.cone.coneOpacity;
    const angle = time * projector.reelTurnsPerSec * Math.PI * 2;
    reelZ.forEach((z, i) => {
      matrix.makeRotationX(angle);
      matrix.setPosition(0, reelY, z);
      reelMesh.setMatrixAt(i, matrix);
    });
    reelMesh.instanceMatrix.needsUpdate = true;
  }

  // Loads the leaf for the title card, then the images in their order; each shows from its next
  // turn on. A file that fails stays a placeholder. Once only.
  function load() {
    loading ??= (async () => {
      leaf = await loadImage(projector.leafUrl).catch(() => null);
      if (shown === 0) draw(0);
      for (const file of projector.frames) {
        const image = await loadImage(`${projector.folder}${file}`).catch(() => null);
        if (image) loaded.set(file, image);
        if (shown > 0 && projector.frames[shown - 1] === file) draw(shown);
      }
    })();
    return loading;
  }

  draw(0);
  shown = 0;
  update(0);

  return {
    group,
    update,
    load,
    setReducedMotion(still) {
      reducedMotion = still;
    },
    // For the tests and the draw-call check.
    parts: { screen, reels: reelMesh, cone },
  };
}
