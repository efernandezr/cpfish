import { describe, it, expect, vi } from 'vitest';
import * as THREE from 'three';
import { config } from '../../shared/config.js';
import { paintNeonPanel, paintNeonLogo, panelHeight, buildSign, neonFrame, activateSign } from '../../src/scene/zone-sign.js';
import { fakeDocument } from '../helpers/fake-canvas.js';

const sign = config.zoneModels['field-school'].sign;
const PARTS = ['sign-pole', 'sign-backing', 'sign-panel', 'sign-arrow', 'sign-bulbs'];
// A stand-in for the loaded logo: the white wordmark's own size.
const LOGO = { width: 1258, height: 473 };

function built(options) {
  const group = buildSign(sign, options);
  group.updateMatrixWorld(true);
  return group;
}
const worldBox = (object) => new THREE.Box3().setFromObject(object);

describe('paintNeonPanel', () => {
  it('paints the frame on a canvas of the panel s size, with no lettering', () => {
    const { doc, calls } = fakeDocument();
    const canvas = paintNeonPanel(doc, sign.panel);
    expect(canvas.width).toBe(sign.panel.canvasWidth);
    expect(canvas.height).toBe(sign.panel.canvasHeight);
    expect(calls.fillText).toHaveLength(0);
    expect(calls.drawImage).toHaveLength(0);
  });
});

describe('paintNeonLogo', () => {
  it('draws the logo centered at logoShare of the width, then the glow twice, the tube and the core onto the panel', () => {
    const { doc, calls } = fakeDocument();
    const canvas = paintNeonPanel(doc, sign.panel);
    paintNeonLogo(doc, canvas, LOGO, sign.panel);
    const placed = calls.drawImage.find((call) => call.source === LOGO);
    const width = sign.panel.canvasWidth * sign.panel.logoShare;
    const height = (width * LOGO.height) / LOGO.width;
    expect(placed.args).toEqual([(sign.panel.canvasWidth - width) / 2, (sign.panel.canvasHeight - height) / 2, width, height]);
    const onPanel = calls.drawImage.filter((call) => call.canvas === canvas);
    expect(onPanel).toHaveLength(4);
    expect(onPanel[0].source).toBe(onPanel[1].source);
    expect(new Set(onPanel.map((call) => call.source)).size).toBe(3);
  });
});

describe('buildSign', () => {
  it('names every part and every material, and stands at the sign spot turned toward +X', () => {
    const group = built();
    expect(group.name).toBe('school-sign');
    expect(group.position.toArray()).toEqual([sign.x, sign.baseY, sign.z]);
    expect(group.rotation.y).toBeCloseTo(Math.PI / 2);
    for (const name of PARTS) {
      const part = group.getObjectByName(name);
      expect(part, name).toBeDefined();
      expect(part.material.name, name).toBe(name);
    }
  });

  it('stacks the pole on the ridge and the panel on the pole, at the panel s own shape', () => {
    const group = built();
    const pole = worldBox(group.getObjectByName('sign-pole'));
    const panel = worldBox(group.getObjectByName('sign-panel'));
    expect(pole.min.y).toBeCloseTo(sign.baseY, 2);
    expect(pole.max.y).toBeCloseTo(sign.baseY + sign.pole.height, 2);
    expect(Math.abs(panel.min.y - pole.max.y)).toBeLessThan(0.01);
    expect(panel.max.y - panel.min.y).toBeCloseTo(panelHeight(sign.panel), 2);
    expect(panel.max.z - panel.min.z).toBeCloseTo(sign.panel.width, 2);
  });

  it('hangs the arrow under the panel at the viewer s left, with the bulbs down its shaft', () => {
    const group = built();
    const panel = worldBox(group.getObjectByName('sign-panel'));
    const arrow = worldBox(group.getObjectByName('sign-arrow'));
    expect(arrow.max.y).toBeLessThanOrEqual(panel.min.y + 1e-6);
    // Seen from +X the viewer's left is +Z: the face frame's x -3.4 lands at z +3.4.
    expect(arrow.getCenter(new THREE.Vector3()).z).toBeCloseTo(sign.z - sign.arrow.x, 1);
    const bulbs = group.getObjectByName('sign-bulbs');
    expect(bulbs.isInstancedMesh).toBe(true);
    expect(bulbs.count).toBe(sign.bulbs.count);
    const matrix = new THREE.Matrix4();
    const at = [];
    for (let i = 0; i < bulbs.count; i += 1) {
      bulbs.getMatrixAt(i, matrix);
      at.push(new THREE.Vector3().setFromMatrixPosition(matrix.premultiply(bulbs.matrixWorld)));
    }
    for (let i = 1; i < at.length; i += 1) {
      expect(at[i].y).toBeLessThan(at[i - 1].y);
      expect(Math.abs(at[i].x - at[0].x)).toBeLessThan(0.01);
      expect(Math.abs(at[i].z - at[0].z)).toBeLessThan(0.01);
    }
    for (const point of at) {
      expect(point.y).toBeLessThanOrEqual(panel.min.y);
      expect(point.y).toBeGreaterThanOrEqual(panel.min.y - sign.arrow.length);
    }
  });

  it('faces the panel toward +X, with the backing behind it', () => {
    const group = built();
    const plane = group.getObjectByName('sign-panel');
    const normal = new THREE.Vector3(0, 0, 1).applyQuaternion(plane.getWorldQuaternion(new THREE.Quaternion()));
    expect(normal.x).toBeCloseTo(1, 5);
    expect(plane.material.isMeshBasicMaterial).toBe(true);
    expect(plane.userData.moving).toBe(true);
    const backing = worldBox(group.getObjectByName('sign-backing'));
    expect(backing.max.x).toBeLessThan(worldBox(plane).min.x);
    expect(group.getObjectByName('sign-arrow').userData.moving).toBe(true);
  });

  it('colors the plain panel with the fill when there is no document', async () => {
    const plain = built();
    const panel = plain.getObjectByName('sign-panel');
    expect(panel.material.map).toBeNull();
    expect(panel.material.color.getStyle()).toBe(new THREE.Color(sign.panel.fill).getStyle());
    await expect(plain.userData.ready).resolves.toBeUndefined();
  });

  it('paints the frame at once and the logo once its image loads', async () => {
    const { doc, calls } = fakeDocument();
    const loadImage = vi.fn(() => Promise.resolve(LOGO));
    const painted = built({ doc, loadImage });
    const texture = painted.getObjectByName('sign-panel').material.map;
    expect(texture).not.toBeNull();
    expect(loadImage).toHaveBeenCalledWith(sign.panel.logo);
    const version = texture.version;
    await painted.userData.ready;
    expect(calls.drawImage.some((call) => call.source === LOGO)).toBe(true);
    expect(texture.version).toBeGreaterThan(version);
  });

  it('keeps the empty frame when the logo fails to load', async () => {
    const { doc, calls } = fakeDocument();
    const warn = vi.spyOn(console, 'warn').mockImplementation(() => {});
    const painted = built({ doc, loadImage: () => Promise.reject(new Error('404')) });
    await painted.userData.ready;
    expect(calls.drawImage).toHaveLength(0);
    expect(warn).toHaveBeenCalled();
    warn.mockRestore();
  });
});

describe('neonFrame', () => {
  const { stepSec } = sign.chase;
  const { count } = sign.bulbs;
  const { dim, periodSec } = sign.flicker;

  it('lights one bulb, the one before it half, and steps down the shaft', () => {
    const first = neonFrame(0, sign).bulbs;
    expect(first).toHaveLength(count);
    expect(first[0]).toBe(1);
    expect(first[count - 1]).toBe(0.5);
    expect(first.filter((value) => value === 0)).toHaveLength(count - 2);
    const next = neonFrame(stepSec * 1.5, sign).bulbs;
    expect(next[1]).toBe(1);
    expect(next[0]).toBe(0.5);
    expect(neonFrame(stepSec * count + stepSec / 2, sign).bulbs).toEqual(first);
  });

  it('dips the panel now and then, once a period', () => {
    expect(neonFrame(0.05, sign).panel).toBe(dim);
    expect(neonFrame(0.2, sign).panel).toBe(1);
    expect(neonFrame(periodSec + 0.05, sign).panel).toBe(dim);
    expect(neonFrame(periodSec - 0.05, sign).panel).toBe(1);
  });
});

describe('activateSign', () => {
  it('drives the bulbs and the panel from the time', () => {
    const group = buildSign(sign);
    // Without a document the panel keeps its fill colour; the flicker scales that base (white under
    // a texture), so the fallback never turns into a white board.
    const panel = group.getObjectByName('sign-panel').material.color;
    const base = panel.clone();
    expect(base.getHex()).toBe(new THREE.Color(sign.panel.fill).getHex());
    const update = activateSign(group, sign);
    expect(update).toBeTypeOf('function');
    update(0);
    const bulbs = group.getObjectByName('sign-bulbs');
    const color = new THREE.Color();
    bulbs.getColorAt(0, color);
    expect(color.getHex()).toBe(new THREE.Color(sign.bulbs.on).getHex());
    bulbs.getColorAt(1, color);
    expect(color.getHex()).toBe(new THREE.Color(sign.bulbs.off).getHex());
    expect(panel.r).toBeCloseTo(base.r * sign.flicker.dim);
    expect(panel.g).toBeCloseTo(base.g * sign.flicker.dim);
    update(0.2);
    expect(panel.r).toBeCloseTo(base.r);
    expect(panel.b).toBeCloseTo(base.b);
  });

  it('lights the chased bulb in its palette colour when the season gives one (Christmas Task 3)', () => {
    const palette = [0xe8412c, 0x2fa84f];
    const group = buildSign(sign);
    const update = activateSign(group, { ...sign, palette });
    const bulbs = group.getObjectByName('sign-bulbs');
    const color = new THREE.Color();
    update(0);
    bulbs.getColorAt(0, color);
    expect(color.getHex()).toBe(palette[0]);
    update(sign.chase.stepSec);
    bulbs.getColorAt(1, color);
    expect(color.getHex()).toBe(palette[1]);
  });

  it('returns null on a group without the sign parts', () => {
    expect(activateSign(new THREE.Group(), sign)).toBeNull();
  });
});
