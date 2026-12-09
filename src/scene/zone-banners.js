import * as THREE from 'three';
import { floorHeight } from '../game/tank.js';
import { hexColor } from '../game/math.js';

// A floating banner with the team's name over each zone (demo design section 6): one sprite
// per zone with a canvas texture, hidden until its zone starts to bloom, then faded in with it.
export function createZoneBanners(config, { doc = document } = {}) {
  const { zones, pieces, banner, floor } = config;
  const group = new THREE.Group();
  group.name = 'zone-banners';
  const sprites = new Map();
  for (const zone of zones) {
    const piece = pieces.find((candidate) => candidate.zone === zone.id);
    const texture = new THREE.CanvasTexture(drawBanner(doc, piece.team, piece.color, banner));
    texture.colorSpace = THREE.SRGBColorSpace;
    const sprite = new THREE.Sprite(
      new THREE.SpriteMaterial({ map: texture, transparent: true, depthWrite: false, opacity: 0 }),
    );
    sprite.name = `banner-zone-${zone.id}`;
    sprite.scale.set(banner.width, banner.height, 1);
    sprite.position.set(zone.x, floorHeight(zone.x, zone.z, floor) + banner.heights[zone.landmark], zone.z);
    sprite.visible = false;
    group.add(sprite);
    sprites.set(zone.id, sprite);
  }
  return {
    group,
    setBloom(zoneId, amount) {
      const sprite = sprites.get(zoneId);
      if (!sprite) return;
      sprite.visible = amount > 0;
      sprite.material.opacity = amount;
    },
  };
}

function drawBanner(doc, text, color, banner) {
  const canvas = doc.createElement('canvas');
  canvas.width = banner.canvasWidth;
  canvas.height = banner.canvasHeight;
  const context = canvas.getContext('2d');
  const inset = banner.borderWidth / 2;
  context.fillStyle = banner.background;
  context.fillRect(0, 0, banner.canvasWidth, banner.canvasHeight);
  context.strokeStyle = hexColor(color);
  context.lineWidth = banner.borderWidth;
  context.strokeRect(inset, inset, banner.canvasWidth - banner.borderWidth, banner.canvasHeight - banner.borderWidth);
  context.fillStyle = banner.textColor;
  context.font = banner.font;
  context.textAlign = 'center';
  context.textBaseline = 'middle';
  context.fillText(text, banner.canvasWidth / 2, banner.canvasHeight / 2, banner.canvasWidth - 4 * banner.borderWidth);
  return canvas;
}
