import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { config } from '../../shared/config.js';
import { makeRadialTexture } from './textures.js';
import { puzzleGeometry } from './puzzle-shape.js';

// Glowing pieces: jigsaw tokens, each in its team's color (config.pieces[i].color, the same
// color as its HUD segment), glowing in that hue, with a sprite halo tinted to match. A sprite
// halo instead of point lights keeps every other material cheap.
// A found piece stops pulsing and bobbing, turns into a green beacon and grows a slowly
// turning check ring, where it stands (demo design section 6); it can no longer trigger
// (checkTriggers already skips found ids), so its own animation just marks that for the player.
// Plan 4 adds the particle sparkle and the team icons.
export function createPieceModels(pieces, { doc = document } = {}) {
  const look = config.pieceModel;
  const beacon = config.pieceBeacon;
  const group = new THREE.Group();
  const halo = makeRadialTexture(doc, look.haloInnerColor, look.haloOuterColor);
  const foundHalo = makeRadialTexture(doc, beacon.haloInnerColor, beacon.haloOuterColor);
  const geometry = puzzleGeometry(look.puzzle);
  const checkGeometry = createCheckRingGeometry(beacon);
  const checkMaterial = new THREE.MeshStandardMaterial({
    color: beacon.color,
    emissive: beacon.emissive,
    emissiveIntensity: beacon.emissiveIntensity,
  });
  const items = new Map();

  for (const piece of pieces) {
    const holder = new THREE.Group();
    holder.position.set(piece.position.x, piece.position.y, piece.position.z);
    const token = new THREE.Mesh(
      geometry,
      new THREE.MeshStandardMaterial({
        color: piece.color,
        emissive: piece.color,
        emissiveIntensity: look.emissiveIntensity,
        roughness: look.roughness,
      }),
    );
    token.name = `piece-${piece.id}-token`;
    // The halo texture is white; the sprite's color tints it to the piece's own color.
    const glow = new THREE.Sprite(
      new THREE.SpriteMaterial({ map: halo, color: piece.color, blending: THREE.AdditiveBlending, depthWrite: false, transparent: true }),
    );
    glow.name = `piece-${piece.id}-glow`;
    glow.scale.setScalar(look.haloScale);
    const check = new THREE.Mesh(checkGeometry, checkMaterial);
    check.name = `piece-${piece.id}-check`;
    check.visible = false;
    holder.add(token, glow, check);
    group.add(holder);
    items.set(piece.id, { holder, token, glow, check, color: piece.color, baseY: piece.position.y, found: false });
  }

  return {
    group,
    update(time) {
      for (const [id, item] of items) {
        if (item.found) {
          item.check.rotation.y = time * beacon.ringSpin;
          continue;
        }
        item.token.rotation.y = time * look.spinSpeed + id;
        item.holder.position.y = item.baseY + Math.sin(time * look.bobSpeed + id) * look.bobHeight;
        item.glow.material.opacity = look.glowBase + Math.sin(time * look.glowSpeed + id) * look.glowRange;
      }
    },
    markFound(id) {
      const item = items.get(id);
      if (!item) return;
      item.found = true;
      item.token.material.color.setHex(beacon.color);
      item.token.material.emissive.setHex(beacon.emissive);
      item.token.material.emissiveIntensity = beacon.emissiveIntensity;
      item.token.rotation.y = 0;
      item.holder.position.y = item.baseY;
      // The found halo is already green: untint it.
      item.glow.material.map = foundHalo;
      item.glow.material.color.setHex(0xffffff);
      item.glow.material.opacity = beacon.glowOpacity;
      item.check.visible = true;
    },
    isFound: (id) => items.get(id)?.found ?? false,
    reset() {
      for (const item of items.values()) {
        item.found = false;
        item.token.material.color.setHex(item.color);
        item.token.material.emissive.setHex(item.color);
        item.token.material.emissiveIntensity = look.emissiveIntensity;
        item.glow.material.map = halo;
        item.glow.material.color.setHex(item.color);
        item.check.visible = false;
      }
    },
  };
}

// A torus ring merged with a check mark of two strokes in its own plane (demo design section 6):
// a short stroke from (-0.45, 0) to (-0.1, -0.35) and a long one from (-0.1, -0.35) to (0.5, 0.4),
// scaled with ringRadius / 1.1 (the radius the stroke coordinates were designed against).
function createCheckRingGeometry(beacon) {
  const ring = new THREE.TorusGeometry(beacon.ringRadius, beacon.ringTube, 10, 48);
  const strokes = mergeGeometries(
    [
      createStrokeGeometry({ x: -0.45, y: 0 }, { x: -0.1, y: -0.35 }, 0.12, 0.08),
      createStrokeGeometry({ x: -0.1, y: -0.35 }, { x: 0.5, y: 0.4 }, 0.12, 0.08),
    ],
    false,
  );
  strokes.scale(beacon.ringRadius / 1.1, beacon.ringRadius / 1.1, 1);
  return mergeGeometries([ring, strokes], false);
}

function createStrokeGeometry(from, to, thickness, depth) {
  const dx = to.x - from.x;
  const dy = to.y - from.y;
  const length = Math.hypot(dx, dy);
  const geometry = new THREE.BoxGeometry(length, thickness, depth);
  geometry.rotateZ(Math.atan2(dy, dx));
  geometry.translate((from.x + to.x) / 2, (from.y + to.y) / 2, 0);
  return geometry;
}
