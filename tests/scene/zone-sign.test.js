import { describe, it, expect } from 'vitest';
import * as THREE from 'three';
import { config } from '../../shared/config.js';
import { SIGN_COPY } from '../../src/ui/copy.js';
import { paintNeonText, buildSign, neonFrame, activateSign } from '../../src/scene/zone-sign.js';
import { fakeDocument } from '../helpers/fake-canvas.js';

const sign = config.zoneModels['field-school'].sign;
const PARTS = ['sign-pole', 'sign-backing', 'sign-band', 'sign-cloud', 'sign-arrow', 'sign-bulbs'];

function built(options) {
  const group = buildSign(sign, SIGN_COPY, options);
  group.updateMatrixWorld(true);
  return group;
}
const worldBox = (object) => new THREE.Box3().setFromObject(object);

describe('paintNeonText', () => {
  it('draws the word once stroked (the halo) and once filled (the core), centered, on a canvas of the given size', () => {
    const { doc, calls } = fakeDocument();
    const canvas = paintNeonText(doc, { ...sign.band, text: SIGN_COPY.band });
    expect(canvas.width).toBe(sign.band.canvasWidth);
    expect(canvas.height).toBe(sign.band.canvasHeight);
    expect(calls.strokeText).toHaveLength(1);
    expect(calls.fillText).toHaveLength(1);
    for (const call of [...calls.strokeText, ...calls.fillText]) {
      expect(call.text).toBe(SIGN_COPY.band);
      expect(call.x).toBe(sign.band.canvasWidth / 2);
    }
  });

  it('paints the cloud shape too when it has lobes', () => {
    const { doc, calls } = fakeDocument();
    const canvas = paintNeonText(doc, { ...sign.cloud, text: SIGN_COPY.top });
    expect(canvas.width).toBe(sign.cloud.canvasWidth);
    expect(canvas.height).toBe(sign.cloud.canvasHeight);
    expect(calls.fillText.map((call) => call.text)).toEqual([SIGN_COPY.top]);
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

  it('stacks the pole on the ridge, the band on the pole and the cloud on the band', () => {
    const group = built();
    const pole = worldBox(group.getObjectByName('sign-pole'));
    const band = worldBox(group.getObjectByName('sign-band'));
    const cloud = worldBox(group.getObjectByName('sign-cloud'));
    expect(pole.min.y).toBeCloseTo(sign.baseY, 2);
    expect(pole.max.y).toBeCloseTo(sign.baseY + sign.pole.height, 2);
    expect(Math.abs(band.min.y - pole.max.y)).toBeLessThan(0.01);
    expect(Math.abs(cloud.min.y - band.max.y)).toBeLessThan(0.01);
    expect(band.max.y - band.min.y).toBeCloseTo(sign.band.height, 2);
    expect(cloud.max.y - cloud.min.y).toBeCloseTo(sign.cloud.height, 2);
  });

  it('hangs the arrow under the band at the viewer s left, with the bulbs down its shaft', () => {
    const group = built();
    const band = worldBox(group.getObjectByName('sign-band'));
    const arrow = worldBox(group.getObjectByName('sign-arrow'));
    expect(arrow.max.y).toBeLessThanOrEqual(band.min.y + 1e-6);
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
      expect(point.y).toBeLessThanOrEqual(band.min.y);
      expect(point.y).toBeGreaterThanOrEqual(band.min.y - sign.arrow.length);
    }
  });

  it('faces the band and the cloud toward +X, with the backing behind them', () => {
    const group = built();
    for (const name of ['sign-band', 'sign-cloud']) {
      const plane = group.getObjectByName(name);
      const normal = new THREE.Vector3(0, 0, 1).applyQuaternion(plane.getWorldQuaternion(new THREE.Quaternion()));
      expect(normal.x, name).toBeCloseTo(1, 5);
      expect(plane.material.isMeshBasicMaterial, name).toBe(true);
      expect(plane.userData.moving, name).toBe(true);
    }
    const backing = worldBox(group.getObjectByName('sign-backing'));
    const band = worldBox(group.getObjectByName('sign-band'));
    expect(backing.max.x).toBeLessThan(band.min.x);
    expect(group.getObjectByName('sign-arrow').userData.moving).toBe(true);
  });

  it('paints the lettering only when it has a document, and colors the plain faces with the fill', () => {
    const plain = built();
    expect(plain.getObjectByName('sign-band').material.map).toBeNull();
    expect(plain.getObjectByName('sign-cloud').material.map).toBeNull();
    expect(plain.getObjectByName('sign-band').material.color.getStyle()).toBe(new THREE.Color(sign.band.fill).getStyle());
    const { doc, calls } = fakeDocument();
    const painted = built({ doc });
    expect(painted.getObjectByName('sign-band').material.map).not.toBeNull();
    expect(painted.getObjectByName('sign-cloud').material.map).not.toBeNull();
    expect(calls.fillText.map((call) => call.text).sort()).toEqual([SIGN_COPY.band, SIGN_COPY.top].sort());
  });
});

describe('neonFrame', () => {
  const { stepSec } = sign.chase;
  const { count } = sign.bulbs;
  const { dim, cloudPeriodSec, bandPeriodSec } = sign.flicker;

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

  it('dips the cloud and the band now and then, each on its own period', () => {
    expect(neonFrame(0.05, sign).cloud).toBe(dim);
    expect(neonFrame(0.2, sign).cloud).toBe(1);
    expect(neonFrame(cloudPeriodSec + 0.05, sign).cloud).toBe(dim);
    expect(neonFrame(bandPeriodSec + 0.05, sign).band).toBe(dim);
    expect(neonFrame(0.2, sign).band).toBe(1);
  });
});

describe('activateSign', () => {
  it('drives the bulbs and the lettering from the time', () => {
    const group = buildSign(sign, SIGN_COPY);
    // Without a document the face keeps its fill colour; the flicker scales that base (white under
    // a texture), so the fallback never turns into a white board.
    const cloud = group.getObjectByName('sign-cloud').material.color;
    const base = cloud.clone();
    expect(base.getHex()).toBe(new THREE.Color(sign.cloud.fill).getHex());
    const update = activateSign(group, sign);
    expect(update).toBeTypeOf('function');
    update(0);
    const bulbs = group.getObjectByName('sign-bulbs');
    const color = new THREE.Color();
    bulbs.getColorAt(0, color);
    expect(color.getHex()).toBe(new THREE.Color(sign.bulbs.on).getHex());
    bulbs.getColorAt(1, color);
    expect(color.getHex()).toBe(new THREE.Color(sign.bulbs.off).getHex());
    expect(cloud.r).toBeCloseTo(base.r * sign.flicker.dim);
    expect(cloud.g).toBeCloseTo(base.g * sign.flicker.dim);
    update(0.2);
    expect(cloud.r).toBeCloseTo(base.r);
    expect(cloud.b).toBeCloseTo(base.b);
  });

  it('lights the chased bulb in its palette colour when the season gives one (Christmas Task 3)', () => {
    const palette = [0xe8412c, 0x2fa84f];
    const group = buildSign(sign, SIGN_COPY);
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
