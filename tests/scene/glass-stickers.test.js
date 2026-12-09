import { describe, it, expect, vi } from 'vitest';
import * as THREE from 'three';
import { createGlassStickers, stickerPlacements } from '../../src/scene/glass-stickers.js';

const TANK = { halfWidth: 60, halfDepth: 60 };

// A small fixture, independent of shared/config.js's real (12-item) sticker list, so these
// structural tests do not shift when the real list changes.
const STICKERS = {
  inset: 0.15,
  margin: 0.3,
  border: 0.22,
  rimPx: 2,
  dilation: { steps: 24, rings: 2 },
  alphaTest: 0.02,
  alphaCut: 128,
  paper: '#f7f4ec',
  edge: 'rgba(0,0,0,0.18)',
  atlasSize: 2048,
  items: [
    { id: 'east-logo', url: '/x.png', wall: 'east', along: 18, y: 13, width: 6, aspect: 1, tilt: 0.05 },
    { id: 'west-logo', url: '/x.png', wall: 'west', along: -14, y: 15, width: 10, aspect: 0.334, tilt: -0.04 },
  ],
};

// A fake document whose canvases record every 2D call, so a test can read the draw sequence or
// confirm nothing was drawn, without a real pixel buffer.
function recordingDoc() {
  const canvases = [];
  return {
    canvases,
    createElement() {
      const calls = [];
      const canvas = { width: 0, height: 0, calls };
      const context = {
        canvas,
        fillStyle: '',
        globalCompositeOperation: 'source-over',
        clearRect: (...args) => calls.push(['clearRect', ...args]),
        fillRect: (...args) => calls.push(['fillRect', ...args]),
        fill: () => calls.push(['fill']),
        drawImage: (source, ...args) => calls.push(['drawImage', source, ...args]),
        getImageData: (x, y, w, h) => ({ data: new Uint8ClampedArray(w * h * 4) }),
        putImageData: () => calls.push(['putImageData']),
      };
      canvas.getContext = () => context;
      canvases.push(canvas);
      return canvas;
    },
  };
}

// A rotation Euler ({ x, y, z }, order 'XYZ', as Object3D.rotation.set takes it) turned into the
// world-space direction its plane's +Z normal points.
function normalFor(rotation) {
  const object = new THREE.Object3D();
  object.rotation.set(rotation.x, rotation.y, rotation.z);
  return new THREE.Vector3(0, 0, 1).applyQuaternion(object.quaternion);
}

describe('stickerPlacements', () => {
  it('places the east sticker inset from the wall, along z', () => {
    const placements = stickerPlacements(TANK, STICKERS);
    const item = STICKERS.items.find((candidate) => candidate.wall === 'east');
    const placement = placements.find((p) => p.id === item.id);
    expect(placement.position.x).toBeCloseTo(TANK.halfWidth - STICKERS.inset, 3);
    expect(placement.position.z).toBeCloseTo(item.along, 3);
    expect(placement.position.y).toBeCloseTo(item.y, 3);
  });

  it('places the west sticker inset from the wall, mirrored on x', () => {
    const placements = stickerPlacements(TANK, STICKERS);
    const item = STICKERS.items.find((candidate) => candidate.wall === 'west');
    const placement = placements.find((p) => p.id === item.id);
    expect(placement.position.x).toBeCloseTo(-(TANK.halfWidth - STICKERS.inset), 3);
  });

  it('faces the east sticker toward the tank center (negative world x normal)', () => {
    const placements = stickerPlacements(TANK, STICKERS);
    const item = STICKERS.items.find((candidate) => candidate.wall === 'east');
    const placement = placements.find((p) => p.id === item.id);
    const normal = normalFor(placement.rotation);
    expect(normal.x).toBeLessThan(0);
  });

  it('sizes each plane to the logo plus the margin on every side', () => {
    const placements = stickerPlacements(TANK, STICKERS);
    for (const item of STICKERS.items) {
      const placement = placements.find((p) => p.id === item.id);
      expect(placement.planeWidth).toBeCloseTo(item.width + 2 * STICKERS.margin, 5);
      expect(placement.planeHeight).toBeCloseTo(item.width * item.aspect + 2 * STICKERS.margin, 5);
    }
  });

  it('copies a pose item as given and assigns atlas cells row-major in item order', () => {
    const stickers = {
      ...STICKERS,
      items: [...STICKERS.items, { id: 'roof', url: '/x.png', pose: { position: { x: 1, y: 2, z: 3 }, rotation: { x: -0.4, y: 0.2, z: 0 } }, width: 3, aspect: 1 }],
    };
    const placements = stickerPlacements(TANK, stickers);
    expect(placements.map((p) => p.cell)).toEqual([
      { col: 0, row: 0 },
      { col: 1, row: 0 },
      { col: 2, row: 0 },
    ]);
    const roof = placements.find((p) => p.id === 'roof');
    expect(roof.position).toEqual({ x: 1, y: 2, z: 3 });
    expect(roof.rotation).toEqual({ x: -0.4, y: 0.2, z: 0 });
  });
});

describe('createGlassStickers', () => {
  it('merges every sticker into one mesh sharing one atlas material', () => {
    const { group } = createGlassStickers(TANK, STICKERS);
    const meshes = [];
    group.traverse((o) => {
      if (o.isMesh) meshes.push(o);
    });
    expect(meshes).toHaveLength(1);
    expect(meshes[0].name).toBe('glass-stickers');
    expect(meshes[0].userData.items).toEqual(STICKERS.items.map((item) => item.id));
  });

  it('has no texture map without a doc', () => {
    const { group } = createGlassStickers(TANK, STICKERS);
    const mesh = group.children.find((o) => o.isMesh);
    expect(mesh.material.map).toBeNull();
  });

  it('draws nothing on the atlas before any logo loads', () => {
    const doc = recordingDoc();
    const { group } = createGlassStickers(TANK, STICKERS, { doc, loadImage: () => new Promise(() => {}) });
    const mesh = group.children.find((o) => o.isMesh);
    expect(mesh.material.map).toBeTruthy();
    expect(mesh.material.alphaTest).toBeGreaterThan(0);
    // The atlas canvas (created once, up front) is the first canvas doc.createElement produced.
    const [atlas] = doc.canvases;
    expect(atlas.calls).toEqual([]);
  });

  it('draws nothing on the atlas and does not reject ready when a logo image fails to load', async () => {
    const warn = vi.spyOn(console, 'warn').mockImplementation(() => {});
    const doc = recordingDoc();
    const { ready } = createGlassStickers(TANK, STICKERS, { doc, loadImage: () => Promise.reject(new Error('network error')) });
    await expect(ready).resolves.toBeUndefined();
    const [atlas] = doc.canvases;
    expect(atlas.calls).toEqual([]);
    expect(warn).toHaveBeenCalledTimes(STICKERS.items.length);
    warn.mockRestore();
  });
});
