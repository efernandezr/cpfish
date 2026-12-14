import { describe, it, expect } from 'vitest';
import * as THREE from 'three';
import { config } from '../../shared/config.js';
import { createThankYouBoard } from '../../src/scene/thank-you-board.js';
import { fakeDocument } from '../helpers/fake-canvas.js';

describe('createThankYouBoard', () => {
  it('builds a group of meshes and a box collider at the board position', () => {
    const { doc } = fakeDocument();
    const { group, collider } = createThankYouBoard(config.thankBoard, 'THANK YOU', { doc });
    let meshes = 0;
    group.traverse((o) => { if (o.isMesh) meshes += 1; });
    expect(meshes).toBeGreaterThan(10);
    expect(collider.type).toBe('box');
    expect(Math.hypot(collider.x - -9, collider.z - 37)).toBeLessThan(0.5);
    expect(collider.yMax - collider.yMin).toBeGreaterThan(config.thankBoard.size.height - 0.5);
  });

  it('paints the word on the plank and repaints on relabel', () => {
    const { doc, calls } = fakeDocument();
    const board = createThankYouBoard(config.thankBoard, 'THANK YOU', { doc });
    expect(calls.fillText.map((c) => c.text)).toContain('THANK YOU');
    let texture = null;
    board.group.traverse((o) => { for (const m of [o.material].flat()) if (m?.map instanceof THREE.CanvasTexture) texture = m.map; });
    expect(texture).not.toBeNull();
    const before = texture.version;
    board.relabel('GRACIAS');
    expect(texture.version).toBeGreaterThan(before);
    expect(calls.fillText.map((c) => c.text)).toContain('GRACIAS');
  });

  it('lays out the same slips every time', () => {
    const { doc } = fakeDocument();
    const a = createThankYouBoard(config.thankBoard, 'X', { doc }).group;
    const b = createThankYouBoard(config.thankBoard, 'X', { doc }).group;
    const rot = (g) => { const r = []; g.traverse((o) => { if (o.isMesh) r.push(o.rotation.z); }); return r; };
    expect(rot(a)).toEqual(rot(b));
  });
});
