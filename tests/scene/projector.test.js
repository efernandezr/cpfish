import { describe, it, expect, vi } from 'vitest';
import * as THREE from 'three';
import { config } from '../../shared/config.js';
import { createProjector, projectorLayout } from '../../src/scene/projector.js';

const look = config.zoneModels['logo-field'];
const flush = () => new Promise((resolve) => setTimeout(resolve, 0));

// Just enough of a 2D canvas: records what each frame draws.
function fakeDoc() {
  const calls = [];
  const context = {
    fillStyle: '',
    font: '',
    textAlign: 'start',
    textBaseline: 'alphabetic',
    fillRect: (...args) => calls.push(['fillRect', ...args]),
    fillText: (text) => calls.push(['fillText', text]),
    drawImage: (image) => calls.push(['drawImage', image.name]),
  };
  return { calls, doc: { createElement: () => ({ width: 0, height: 0, getContext: () => context }) } };
}
// One frame on the screen, in seconds; the times below are counted in frames so the rhythm can change.
const S = config.projector.secondsPerFrame;
const make = (frames, loadImage = vi.fn(async (url) => ({ name: url })), doc = fakeDoc()) => ({
  ...doc,
  loadImage,
  projector: createProjector(look, { ...config.projector, frames }, { titleText: 'GDM Crazy 2026', placeholder: (n) => `Highlight ${n}`, doc: doc.doc, loadImage }),
});
const texts = (calls) => calls.filter(([kind]) => kind === 'fillText').map(([, text]) => text);

describe('createProjector', () => {
  it('opens on the title card and loads nothing before load()', () => {
    const { calls, loadImage, projector } = make(['01.jpg']);
    expect(texts(calls)).toEqual(['GDM Crazy 2026']);
    expect(loadImage).not.toHaveBeenCalled();
    expect(projector.parts.screen.material.map.isCanvasTexture).toBe(true);
  });

  it('draws on a 512 by 288 canvas shown with nearest-pixel filtering, so the pixels show', () => {
    const { projector } = make([]);
    const { map } = projector.parts.screen.material;
    expect([map.image.width, map.image.height]).toEqual([config.projector.frameWidth, config.projector.frameHeight]);
    expect(map.magFilter).toBe(THREE.NearestFilter);
  });

  it('shows a placeholder for a frame whose image has not arrived, then the image once loaded', async () => {
    const { calls, projector, loadImage } = make(['01.jpg', '02.jpg']);
    projector.update(S + 0.5);
    expect(texts(calls).at(-1)).toBe('Highlight 1');
    await projector.load();
    expect(loadImage.mock.calls.map(([url]) => url)).toEqual([config.projector.leafUrl, '/highlights/01.jpg', '/highlights/02.jpg']);
    expect(calls.at(-1)).toEqual(['drawImage', '/highlights/01.jpg']);
    projector.update(2 * S + 0.5);
    expect(calls.at(-1)).toEqual(['drawImage', '/highlights/02.jpg']);
    projector.update(3 * S + 0.5);
    expect(calls.filter(([kind]) => kind === 'drawImage').at(-1)).toEqual(['drawImage', config.projector.leafUrl]);
    expect(texts(calls).at(-1)).toBe('GDM Crazy 2026');
    await projector.load();
    expect(loadImage).toHaveBeenCalledTimes(3);
  });

  it('keeps a placeholder for an image that fails', async () => {
    const loadImage = vi.fn(async (url) => (url.endsWith('01.jpg') ? Promise.reject(new Error('404')) : { name: url }));
    const { calls, projector } = make(['01.jpg'], loadImage);
    await projector.load();
    projector.update(S + 0.1);
    expect(texts(calls).at(-1)).toBe('Highlight 1');
  });

  it('dims the screen and brightens the cone at each frame change, but not under reduced motion', () => {
    const { projector } = make(['01.jpg']);
    const { screen, cone } = projector.parts;
    projector.update(S + 0.1);
    expect(screen.material.color.r).toBeCloseTo(look.projector.screenDim, 5);
    expect(cone.material.opacity).toBe(look.projector.cone.flickerOpacity);
    projector.update(S + 0.4);
    expect(screen.material.color.r).toBe(1);
    expect(cone.material.opacity).toBe(look.projector.cone.coneOpacity);
    projector.setReducedMotion(true);
    projector.update(2 * S + 0.1);
    expect(screen.material.color.r).toBe(1);
    expect(cone.material.blending).toBe(THREE.AdditiveBlending);
  });

  it('turns the two reels at the configured rate', () => {
    const { projector } = make([]);
    const { reels } = projector.parts;
    const at = (time) => {
      projector.update(time);
      const matrix = new THREE.Matrix4();
      reels.getMatrixAt(0, matrix);
      return new THREE.Euler().setFromRotationMatrix(matrix).x;
    };
    expect(reels.count).toBe(2);
    expect(at(0)).toBeCloseTo(0, 5);
    expect(at(0.25 / config.projector.reelTurnsPerSec)).toBeCloseTo(Math.PI / 2, 5);
  });

  it('runs the cone from the lens to the middle of the screen', () => {
    const { projector } = make([]);
    const { screen, lens } = projectorLayout(look);
    const box = new THREE.Box3().setFromObject(projector.parts.cone);
    expect(Math.abs(box.max.z - lens.z)).toBeLessThan(look.projector.cone.nearRadius * 2);
    expect(box.min.z).toBeLessThan(screen.z + 0.5);
    expect(box.max.y).toBeGreaterThan(screen.y);
  });

  it('stays a plain screen without a document', () => {
    const projector = createProjector(look, config.projector, { titleText: 'x', placeholder: () => 'y', doc: undefined });
    expect(projector.parts.screen.material.map).toBeNull();
    expect(() => projector.update(7)).not.toThrow();
  });
});
