import { describe, it, expect, vi } from 'vitest';
import * as THREE from 'three';
import { config } from '../../shared/config.js';
import { createSubModel } from '../../src/scene/sub-model.js';
import { hullRadius, COCKPIT } from '../../src/scene/sub-parts.js';

// Just enough of a 2D canvas for the textures the sub draws (blob shadow, glows,
// the logo sticker fallback and its one-color recolor). Records the calls the
// recolor step makes (drawImage, globalCompositeOperation, fillStyle) so tests
// can check the sticker is filled with one flat color.
function fakeDoc() {
  return {
    createElement(tag) {
      if (tag !== 'canvas') throw new Error(`Unexpected element: ${tag}`);
      const context = {
        fillStyle: '',
        strokeStyle: '',
        font: '',
        textAlign: 'start',
        textBaseline: 'alphabetic',
        lineWidth: 1,
        globalCompositeOperation: 'source-over',
        drawImageCalls: [],
        fillRectCalls: [],
        createRadialGradient: () => ({ addColorStop() {} }),
        fillRect(...args) { context.fillRectCalls.push(args); },
        fillText() {},
        strokeRect() {},
        measureText: () => ({ width: 10 }),
        drawImage(image, ...args) { context.drawImageCalls.push({ image, args }); },
      };
      return { width: 0, height: 0, getContext: () => context };
    },
  };
}

const PART_NAMES = [
  'hull',
  'hull-bands',
  'dome',
  'dome-frame',
  'pilot',
  'portholes',
  'headlights',
  'propeller',
  'propeller-cage',
  'fins',
  'rudder',
  'skids',
  'mast',
  'hull-stripe',
];

const WITH_DECAL = { ...config.subModel, decal: { enabled: true } };

const STEP = 1 / 60;
const FORWARD = { forward: 1, turn: 0, vertical: 0 };
const STILL = { forward: 0, turn: 0, vertical: 0 };

function makeModel(overrides = {}) {
  return createSubModel(config.floor, config.subModel, { doc: fakeDoc(), maxSpeed: config.sub.maxSpeed, ...overrides });
}

function makeDecalModel(overrides = {}) {
  return createSubModel(config.floor, WITH_DECAL, { doc: fakeDoc(), maxSpeed: config.sub.maxSpeed, ...overrides });
}

// A sub cruising toward -Z (yaw 0) at the given horizontal speed.
function cruise(model, sub, speed, seconds) {
  const steps = Math.round(seconds / STEP);
  for (let i = 0; i < steps; i += 1) {
    sub.velocity.z = -speed;
    sub.position.z += sub.velocity.z * STEP;
    model.update(sub, speed > 0 ? FORWARD : STILL, STEP);
  }
}

function triangles(mesh) {
  const { geometry } = mesh;
  const perCopy = geometry.index ? geometry.index.count / 3 : geometry.attributes.position.count / 3;
  return perCopy * (mesh.isInstancedMesh ? mesh.count : 1);
}

describe('createSubModel', () => {
  it('names every part so tests and later plans can find it', () => {
    const { group } = makeModel();
    for (const name of PART_NAMES) {
      expect(group.getObjectByName(name), name).toBeDefined();
    }
  });

  it('stays within the triangle budget', () => {
    const { group } = makeModel();
    let total = 0;
    group.traverse((object) => {
      if (object.isMesh) total += triangles(object);
    });
    expect(total).toBeGreaterThan(0);
    expect(total).toBeLessThanOrEqual(config.subModel.maxTriangles);
  });

  it('leaves a bubble trail at speed that dies out once the sub stops', () => {
    const model = makeModel();
    const sub = { position: { x: 0, y: 8, z: 40 }, velocity: { x: 0, y: 0, z: 0 }, yaw: 0 };
    expect(model.trail.isInstancedMesh).toBe(true);

    cruise(model, sub, config.sub.maxSpeed, 1);
    expect(model.trail.userData.alive).toBeGreaterThanOrEqual(10);

    cruise(model, sub, 0, config.subModel.trail.lifeSec + 0.5);
    expect(model.trail.userData.alive).toBe(0);
  });

  it('spins the propeller at speed', () => {
    const model = makeModel();
    const sub = { position: { x: 0, y: 8, z: 40 }, velocity: { x: 0, y: 0, z: -config.sub.maxSpeed }, yaw: 0 };
    const propeller = model.group.getObjectByName('propeller');
    model.update(sub, FORWARD, STEP);
    const before = propeller.rotation.z;
    model.update(sub, FORWARD, STEP);
    expect(propeller.rotation.z).not.toBe(before);
  });

  it('has no decal and requests no logo texture while subModel.decal is off (the demo default)', async () => {
    const loadTexture = vi.fn(() => Promise.resolve({ image: {} }));
    const model = makeModel({ logoUrl: config.brand.gdmLogo, loadTexture });
    expect(model.group.getObjectByName('decal')).toBeUndefined();
    expect(loadTexture).not.toHaveBeenCalled();
    await expect(model.logoReady).resolves.toBeUndefined();
  });
});

describe('createSubModel logo sticker', () => {
  it('has exactly two sticker meshes on the decal part and no plate meshes', () => {
    const { group } = makeDecalModel();
    const decal = group.getObjectByName('decal');
    expect(decal).toBeDefined();
    expect(decal.children.map((child) => child.name).sort()).toEqual(['decal-logo-left', 'decal-logo-right']);
    expect(group.getObjectByName('decal-left')).toBeUndefined();
    expect(group.getObjectByName('decal-right')).toBeUndefined();
  });

  it('lies flush on the hull surface, within 0.03 of hullRadius(z) at every vertex', () => {
    const { group } = makeDecalModel();
    for (const name of ['decal-logo-left', 'decal-logo-right']) {
      const { position } = group.getObjectByName(name).geometry.attributes;
      for (let i = 0; i < position.count; i += 1) {
        const x = position.getX(i);
        const y = position.getY(i);
        const z = position.getZ(i);
        const distance = Math.hypot(x, y);
        expect(Math.abs(distance - hullRadius(z))).toBeLessThanOrEqual(0.03);
      }
    }
  });

  it('reads left to right from outside on both sides, not mirrored', () => {
    const { group } = makeDecalModel();
    const byUv = (mesh, key, value) => {
      const { position, uv } = mesh.geometry.attributes;
      const rows = [];
      for (let i = 0; i < position.count; i += 1) {
        if (uv.getComponent(i, key) === value) rows.push({ y: position.getY(i), z: position.getZ(i) });
      }
      return rows;
    };
    const avg = (rows, key) => rows.reduce((sum, row) => sum + row[key], 0) / rows.length;

    const right = group.getObjectByName('decal-logo-right');
    const rightAtU0 = byUv(right, 0, 0);
    const rightAtU1 = byUv(right, 0, 1);
    expect(rightAtU0.length).toBeGreaterThan(0);
    expect(rightAtU1.length).toBeGreaterThan(0);
    expect(avg(rightAtU0, 'z')).toBeGreaterThan(avg(rightAtU1, 'z'));

    const left = group.getObjectByName('decal-logo-left');
    const leftAtU0 = byUv(left, 0, 0);
    const leftAtU1 = byUv(left, 0, 1);
    expect(avg(leftAtU0, 'z')).toBeLessThan(avg(leftAtU1, 'z'));

    for (const mesh of [right, left]) {
      const atV0 = byUv(mesh, 1, 0);
      const atV1 = byUv(mesh, 1, 1);
      expect(avg(atV1, 'y')).toBeGreaterThan(avg(atV0, 'y'));
    }
  });

  it('recolors the loaded logo image to one flat color through source-in compositing', async () => {
    const image = { width: 300, height: 300 };
    const model = makeDecalModel({
      logoUrl: config.brand.gdmLogo,
      loadTexture: () => Promise.resolve({ image }),
    });
    await model.logoReady;
    const right = model.group.getObjectByName('decal-logo-right');
    const left = model.group.getObjectByName('decal-logo-left');
    expect(right.material).toBe(left.material);
    const map = right.material.map;
    expect(map.isCanvasTexture).toBe(true);
    const context = map.image.getContext('2d');
    expect(context.drawImageCalls).toHaveLength(1);
    expect(context.drawImageCalls[0].image).toBe(image);
    expect(context.globalCompositeOperation).toBe('source-in');
    expect(context.fillStyle).toBe(`#${new THREE.Color(config.subModel.colors.logo).getHexString()}`);
    expect(context.fillRectCalls).toHaveLength(1);
  });

  it('keeps the fallback GDM canvas text and warns exactly once when the logo fails to load', async () => {
    const warn = vi.spyOn(console, 'warn').mockImplementation(() => {});
    const model = makeDecalModel({
      logoUrl: config.brand.gdmLogo,
      loadTexture: () => Promise.reject(new Error('network down')),
    });
    await expect(model.logoReady).resolves.toBeUndefined();
    const logo = model.group.getObjectByName('decal-logo-right');
    expect(logo.material.map.isCanvasTexture).toBe(true);
    expect(warn).toHaveBeenCalledTimes(1);
    warn.mockRestore();
  });

  it('still stays within the triangle budget with the sticker and stripe added', () => {
    const { group } = makeDecalModel();
    let total = 0;
    group.traverse((object) => {
      if (object.isMesh) {
        const { geometry } = object;
        total += geometry.index ? geometry.index.count / 3 : geometry.attributes.position.count / 3;
      }
    });
    expect(total).toBeLessThanOrEqual(config.subModel.maxTriangles);
  });
});

describe('createSubModel team sticker (Plan 4)', () => {
  const svg = '<svg xmlns="http://www.w3.org/2000/svg" width="256" height="256"></svg>';

  it('builds both flanks as one hidden mesh, so no team costs no draw call', () => {
    const model = makeModel();
    const sticker = model.group.getObjectByName('team-sticker');
    expect(sticker.isMesh).toBe(true);
    expect(sticker.visible).toBe(false);
    expect(model.group.getObjectsByProperty('name', 'team-sticker')).toHaveLength(1);
    expect(sticker.material.transparent).toBe(true);
  });

  it('draws the team tile on a canvas and shows it, then hides it again for no team', async () => {
    const image = { width: 256, height: 256 };
    const loadImage = vi.fn(async () => image);
    const model = makeModel({ loadImage });
    await model.setTeamSticker(svg);
    expect(loadImage.mock.calls[0][0]).toMatch(/^data:image\/svg\+xml;charset=utf-8,/);
    expect(decodeURIComponent(loadImage.mock.calls[0][0].split(',')[1])).toBe(svg);
    const sticker = model.group.getObjectByName('team-sticker');
    expect(sticker.visible).toBe(true);
    expect(sticker.material.map.isCanvasTexture).toBe(true);
    expect(sticker.material.map.image.width).toBe(config.subModel.teamSticker.canvasPx);
    await model.setTeamSticker(null);
    expect(sticker.visible).toBe(false);
  });

  it('never lets a slow tile replace a later removal, and warns when the image fails', async () => {
    let finish;
    const model = makeModel({ loadImage: () => new Promise((resolve) => (finish = resolve)) });
    const slow = model.setTeamSticker(svg);
    await model.setTeamSticker(null);
    finish({ width: 1, height: 1 });
    await slow;
    expect(model.group.getObjectByName('team-sticker').visible).toBe(false);
    const warn = vi.spyOn(console, 'warn').mockImplementation(() => {});
    const broken = makeModel({ loadImage: async () => Promise.reject(new Error('no')) });
    await broken.setTeamSticker(svg);
    expect(warn).toHaveBeenCalledTimes(1);
    warn.mockRestore();
  });

  it('hides a showing tile when a later team fails to load, rather than leaving the stale one up', async () => {
    const warn = vi.spyOn(console, 'warn').mockImplementation(() => {});
    const other = '<svg xmlns="http://www.w3.org/2000/svg" width="256" height="256"><circle/></svg>';
    const loadImage = vi.fn().mockResolvedValueOnce({ width: 256, height: 256 }).mockRejectedValueOnce(new Error('no'));
    const model = makeModel({ loadImage });
    await model.setTeamSticker(svg);
    const sticker = model.group.getObjectByName('team-sticker');
    expect(sticker.visible).toBe(true);
    await model.setTeamSticker(other);
    expect(sticker.visible).toBe(false);
    expect(warn).toHaveBeenCalledTimes(1);
    warn.mockRestore();
  });
});

describe('the Santa hat', () => {
  const HAT = config.christmas.hat;
  const pilotOf = (subModel) => createSubModel(config.floor, subModel, { doc: fakeDoc(), maxSpeed: config.sub.maxSpeed }).group.getObjectByName('pilot');

  it('replaces the cap and brim with a cone, a brim and a bobble in the season', () => {
    const plain = pilotOf(config.subModel);
    const pilot = pilotOf({ ...config.subModel, hat: HAT });
    for (const name of ['santa-hat', 'santa-hat-brim', 'santa-hat-bobble']) {
      expect(pilot.getObjectByName(name), name).toBeDefined();
    }
    expect(pilot.getObjectByName('santa-hat').geometry.type).toBe('ConeGeometry');
    expect(pilot.getObjectByName('santa-hat').material.color.getHex()).toBe(HAT.color);
    expect(pilot.getObjectByName('santa-hat-brim').material.color.getHex()).toBe(HAT.trim);
    expect(pilot.getObjectByName('santa-hat-bobble').material.color.getHex()).toBe(HAT.trim);
    // Same count: shoulders, head, two eyes, plus three hat parts instead of cap and brim plus one.
    expect(pilot.children).toHaveLength(plain.children.length + 1);
    expect(pilot.children.some((c) => c.geometry.type === 'CylinderGeometry')).toBe(false);
  });

  it('keeps the bobble inside the dome glass', () => {
    const pilot = pilotOf({ ...config.subModel, hat: HAT });
    const bobble = pilot.getObjectByName('santa-hat-bobble');
    const radius = bobble.geometry.parameters.radius;
    const centre = new THREE.Vector3(0, COCKPIT.baseY, COCKPIT.z);
    expect(bobble.position.distanceTo(centre) + radius).toBeLessThan(COCKPIT.radius);
  });

  it('leaves the pilot as today without a hat', () => {
    const pilot = pilotOf(config.subModel);
    expect(pilot.children.map((c) => c.geometry.type)).toEqual([
      'SphereGeometry', 'SphereGeometry', 'SphereGeometry', 'CylinderGeometry', 'SphereGeometry', 'SphereGeometry',
    ]);
    expect(pilot.getObjectByName('santa-hat')).toBeUndefined();
  });
});
