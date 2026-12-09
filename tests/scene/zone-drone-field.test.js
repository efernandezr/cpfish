// @vitest-environment jsdom
import { describe, it, expect, vi } from 'vitest';
import { readFileSync } from 'node:fs';
import * as THREE from 'three';
import { config } from '../../shared/config.js';
import { withSeason } from '../../src/game/season.js';
import { buildDroneField, droneFieldColliders, activateDroneField, dronePose, mastTop, panelMatrix } from '../../src/scene/zone-drone-field.js';
import { mergeByMaterial } from '../../src/scene/merge-by-material.js';
import { createLandmark, landmarkColliders } from '../../src/scene/landmarks.js';
import { boxOf, worstOutside } from '../helpers/zone-test-helpers.js';

const look = config.zoneModels['drone-field'];
const MAST = ['mast-pad', 'mast-pole', 'mast-bracket'];
const lynxText = readFileSync('public/brand/lynx-logo.svg', 'utf8');
// Vertices of `mesh` whose color is `hex`, as [position, normal] pairs in the landmark's frame.
function verticesColored(mesh, hex) {
  const color = new THREE.Color(hex);
  const { position, normal, color: colors } = mesh.geometry.attributes;
  const found = [];
  for (let i = 0; i < colors.count; i += 1) {
    if (Math.abs(colors.getX(i) - color.r) < 1e-4 && Math.abs(colors.getY(i) - color.g) < 1e-4 && Math.abs(colors.getZ(i) - color.b) < 1e-4) {
      found.push([new THREE.Vector3().fromBufferAttribute(position, i), new THREE.Vector3().fromBufferAttribute(normal, i)]);
    }
  }
  return found;
}
const toPanel = (point) => point.clone().applyMatrix4(panelMatrix(look).invert());
const positionAt = (mesh, i) => new THREE.Vector3().setFromMatrixPosition(new THREE.Matrix4().fromArray(mesh.instanceMatrix.array, i * 16));

// The landmark as createLandmark builds it, activated with the logo text handed in directly.
async function activatedWithLogo(fetchText = async () => lynxText) {
  const landmark = mergeByMaterial(buildDroneField(look), 'landmark:drone-field');
  activateDroneField(landmark, look, { fetchText });
  await landmark.userData.ready;
  return landmark;
}

describe('dronePose', () => {
  const drone = look.drones[0];

  it('flies a closed loop around its center, at its height give or take the bob', () => {
    const start = dronePose(drone, 0, look.drone.bob);
    const lap = dronePose(drone, drone.periodSec, look.drone.bob);
    expect(lap.x).toBeCloseTo(start.x);
    expect(lap.y).toBeCloseTo(start.y);
    expect(lap.z).toBeCloseTo(start.z);
    for (let t = 0; t < drone.periodSec; t += 0.5) {
      const pose = dronePose(drone, t, look.drone.bob);
      expect(Math.abs(pose.y - drone.height)).toBeLessThanOrEqual(look.drone.bob + 1e-9);
      expect(Math.abs(pose.x - drone.center.x)).toBeLessThanOrEqual(drone.radiusX + 1e-9);
      expect(Math.abs(pose.z - drone.center.z)).toBeLessThanOrEqual(drone.radiusZ + 1e-9);
    }
  });

  it('faces the way it flies', () => {
    const a = dronePose(drone, 1, 0);
    const b = dronePose(drone, 1.01, 0);
    const move = { x: b.x - a.x, z: b.z - a.z };
    const along = (-Math.sin(a.yaw) * move.x - Math.cos(a.yaw) * move.z) / Math.hypot(move.x, move.z);
    expect(along).toBeGreaterThan(0.99);
  });
});

describe('buildDroneField', () => {
  it('names every part, with one body and one scan per drone and four rotors each', () => {
    const field = buildDroneField(look);
    expect(field.name).toBe('drone-field');
    for (const name of MAST) expect(field.getObjectByName(name), name).toBeDefined();
    expect(field.getObjectByName('drone-bodies').count).toBe(look.drones.length);
    expect(field.getObjectByName('drone-rotors').count).toBe(4 * look.drones.length);
    expect(field.getObjectByName('drone-scans').count).toBe(look.drones.length);
    for (const name of ['drone-bodies', 'drone-rotors', 'drone-scans']) {
      const mesh = field.getObjectByName(name);
      expect(mesh.isInstancedMesh, name).toBe(true);
      expect(mesh.userData.moving, name).toBe(true);
      expect(mesh.frustumCulled, name).toBe(false);
    }
  });

  it('stands the pole on its pad up to the bracket, with the panel on top', () => {
    const field = buildDroneField(look);
    const pad = boxOf(field.getObjectByName('mast-pad'));
    const pole = boxOf(field.getObjectByName('mast-pole'));
    const bracket = boxOf(field.getObjectByName('mast-bracket'));
    expect(pad.min.y).toBeCloseTo(0);
    expect(pole.min.y).toBeCloseTo(look.mast.padHeight);
    expect(pole.max.y).toBeCloseTo(look.mast.height);
    expect(bracket.max.y).toBeCloseTo(look.mast.height);
    expect(bracket.min.z).toBeCloseTo(0);
    expect(bracket.max.z).toBeCloseTo(look.panel.standoff);
    const { panel } = look;
    const middle = look.mast.height - panel.bracket / 2;
    expect(mastTop(look)).toBeGreaterThan(middle + (panel.height / 2) * Math.cos(panel.tilt) - 1e-6);
  });

  it('brightens the translucent scans on bloom', () => {
    const field = buildDroneField(look);
    const scans = field.getObjectByName('drone-scans').material;
    expect(field.userData.lightMaterials).toContain(scans);
    expect(scans.transparent).toBe(true);
    expect(scans.depthWrite).toBe(false);
    expect(scans.opacity).toBeCloseTo(look.scan.opacity);
  });
});

describe('droneFieldColliders', () => {
  it('makes the pole one solid cylinder and the panel one solid box; the drones and scans stay soft', () => {
    const colliders = droneFieldColliders(look);
    expect(colliders.map((c) => c.type)).toEqual(['cylinder', 'box']);
    expect(colliders[0]).toEqual({ type: 'cylinder', x: 0, z: 0, radius: look.mast.colliderRadius, yMin: 0, yMax: look.mast.height });
    expect(colliders[1].halfX).toBeCloseTo(look.panel.width / 2);
    expect(colliders[1].yMax).toBeCloseTo(mastTop(look));
    const field = buildDroneField(look);
    for (const name of MAST) expect(worstOutside(field.getObjectByName(name), colliders), name).toBeLessThanOrEqual(0.05);
  });

  it('covers the panel, its logo and its star: no vertex outside the colliders', async () => {
    const landmark = await activatedWithLogo();
    const colliders = droneFieldColliders(look);
    for (const name of ['mast-panel', 'mast-star']) expect(worstOutside(landmark.getObjectByName(name), colliders), name).toBeLessThanOrEqual(0.01);
  });
});

describe('the dressed drone field in the tank', () => {
  it('merges the mast by material, keeps the drones apart, and matches its colliders', async () => {
    // createLandmark's default fetch fails in node: it warns once and the plate stays empty.
    const warn = vi.spyOn(console, 'warn').mockImplementation(() => {});
    const landmark = createLandmark('drone-field');
    const fixed = landmark.children.filter((child) => child.isMesh && !child.isInstancedMesh && !child.userData.moving);
    expect(fixed.length).toBe(new Set(fixed.map((mesh) => mesh.material)).size);
    expect(fixed.length).toBeLessThanOrEqual(2);
    expect(landmarkColliders('drone-field')).toEqual(droneFieldColliders(look));
    await landmark.userData.ready;
    warn.mockRestore();
  });

  it('flies the drones, slides the scans under them and spins the rotors with the tank time only', () => {
    const landmark = mergeByMaterial(buildDroneField(look), 'landmark:drone-field');
    const update = activateDroneField(landmark, look, { fetchText: () => new Promise(() => {}) });
    const bodies = landmark.getObjectByName('drone-bodies');
    const rotors = landmark.getObjectByName('drone-rotors');
    const scans = landmark.getObjectByName('drone-scans');
    update(3);
    look.drones.forEach((drone, i) => {
      const pose = dronePose(drone, 3, look.drone.bob);
      const body = positionAt(bodies, i);
      expect(body.x).toBeCloseTo(pose.x);
      expect(body.y).toBeCloseTo(pose.y);
      expect(body.z).toBeCloseTo(pose.z);
      const scan = positionAt(scans, i);
      expect(scan.x).toBeCloseTo(pose.x);
      expect(scan.y).toBeCloseTo(look.scan.y);
      expect(scan.z).toBeCloseTo(pose.z);
    });
    const held = Array.from(rotors.instanceMatrix.array);
    update(3);
    expect(Array.from(rotors.instanceMatrix.array)).toEqual(held);
    update(3.05);
    expect(Array.from(rotors.instanceMatrix.array)).not.toEqual(held);
  });

  it('tilts a solar panel of dark cells in a silver frame toward the surface, facing +Z', () => {
    const landmark = mergeByMaterial(buildDroneField(look), 'landmark:drone-field');
    activateDroneField(landmark, look, { fetchText: () => new Promise(() => {}) });
    const panel = landmark.getObjectByName('mast-panel');
    expect(panel.material.vertexColors).toBe(true);
    const { cells, colors, tilt } = look.panel;
    const cellVertices = verticesColored(panel, colors.cell);
    // Two triangles per cell, non-indexed.
    expect(cellVertices).toHaveLength(6 * cells.columns * cells.rows);
    for (const [, normal] of cellVertices) {
      expect(normal.x).toBeCloseTo(0, 5);
      expect(normal.y).toBeCloseTo(Math.sin(tilt), 5);
      expect(normal.z).toBeCloseTo(Math.cos(tilt), 5);
    }
    expect(verticesColored(panel, colors.frame).length).toBeGreaterThan(0);
    expect(verticesColored(panel, colors.gutter).length).toBeGreaterThan(0);
    const size = boxOf(panel).getSize(new THREE.Vector3());
    expect(size.x).toBeCloseTo(look.panel.width, 3);
  });

  it('stands the Lynx logo on the cream strip along the bottom frame, with a glowing star that brightens on bloom', async () => {
    const landmark = await activatedWithLogo();
    const panel = landmark.getObjectByName('mast-panel');
    const { panel: size, logo } = look;
    const stripTop = -size.height / 2 + size.frame + logo.strip.height;
    const stripBottom = -size.height / 2 + size.frame;
    expect(verticesColored(panel, logo.strip.color).length).toBeGreaterThan(0);
    const ink = verticesColored(panel, logo.ink);
    expect(ink.length).toBeGreaterThan(100);
    const star = landmark.getObjectByName('mast-star');
    const starPoints = [];
    const { position } = star.geometry.attributes;
    for (let i = 0; i < position.count; i += 1) starPoints.push(new THREE.Vector3().fromBufferAttribute(position, i));
    for (const point of [...ink.map(([p]) => p), ...starPoints]) {
      const local = toPanel(point);
      expect(Math.abs(local.x)).toBeLessThanOrEqual(logo.inner / 2 + 1e-6);
      expect(local.y).toBeGreaterThan(stripBottom);
      expect(local.y).toBeLessThan(stripTop);
      expect(local.z).toBeGreaterThan(size.thickness / 2);
    }
    // The star sits in the eye, left of the logo's middle.
    expect(Math.max(...starPoints.map((p) => toPanel(p).x))).toBeLessThan(0);
    expect(star.material.emissive.getHex()).toBe(logo.star.emissive);
    expect(star.material.emissiveIntensity).toBeCloseTo(logo.star.intensity);
    expect(star.material.userData.bloomRange).toEqual({ base: logo.star.intensity, peak: logo.star.bloomIntensity });
    expect(landmark.userData.lightMaterials).toContain(star.material);
  });

  it('draws every drone at its configured scale', () => {
    const landmark = mergeByMaterial(buildDroneField(look), 'landmark:drone-field');
    const update = activateDroneField(landmark, look, { fetchText: () => new Promise(() => {}) });
    update(2);
    const bodies = landmark.getObjectByName('drone-bodies');
    const scale = new THREE.Vector3();
    const matrix = new THREE.Matrix4();
    for (let i = 0; i < bodies.count; i += 1) {
      bodies.getMatrixAt(i, matrix);
      matrix.decompose(new THREE.Vector3(), new THREE.Quaternion(), scale);
      expect(scale.x).toBeCloseTo(look.drone.scale);
      expect(scale.y).toBeCloseTo(look.drone.scale);
    }
  });

  it('keeps the strip empty when the logo file fails to load', async () => {
    const warn = vi.spyOn(console, 'warn').mockImplementation(() => {});
    const landmark = await activatedWithLogo(() => Promise.reject(new Error('404')));
    expect(landmark.getObjectByName('mast-panel')).toBeDefined();
    expect(landmark.getObjectByName('mast-star')).toBeUndefined();
    expect(warn).toHaveBeenCalledTimes(1);
    warn.mockRestore();
  });
});

describe('Christmas at the Lynx station', () => {
  const seasonal = withSeason(config, 'christmas').seasonal;
  const seasonalLandmark = (extra = {}) => {
    const landmark = mergeByMaterial(buildDroneField(look, { seasonal }), 'landmark:drone-field');
    const update = activateDroneField(landmark, look, { fetchText: async () => lynxText, seasonal, ...extra });
    return { landmark, update };
  };

  it('hangs one present under each drone, drop below it, at two times', () => {
    const { landmark, update } = seasonalLandmark();
    const presents = landmark.getObjectByName('christmas-presents');
    const bodies = landmark.getObjectByName('drone-bodies');
    expect(presents.count).toBe(look.drones.length);
    for (const time of [0, 7.3]) {
      update(time);
      for (let i = 0; i < presents.count; i += 1) {
        const drone = positionAt(bodies, i);
        const present = positionAt(presents, i);
        expect(present.x).toBeCloseTo(drone.x);
        expect(present.z).toBeCloseTo(drone.z);
        expect(present.y).toBeCloseTo(drone.y - seasonal.presents.drop);
      }
    }
  });

  it('wraps each present with a ribbon that follows it', () => {
    const { landmark, update } = seasonalLandmark();
    update(3);
    const presents = landmark.getObjectByName('christmas-presents');
    const ribbons = landmark.getObjectByName('christmas-present-ribbons');
    expect(ribbons.count).toBe(presents.count);
    for (let i = 0; i < presents.count; i += 1) expect(positionAt(ribbons, i).distanceTo(positionAt(presents, i))).toBeLessThan(1e-6);
  });

  it('cycles the present colours through the config list', () => {
    const { landmark } = seasonalLandmark();
    const presents = landmark.getObjectByName('christmas-presents');
    const color = new THREE.Color();
    for (let i = 0; i < presents.count; i += 1) {
      presents.getColorAt(i, color);
      expect(color.getHex()).toBe(new THREE.Color(seasonal.presents.colors[i % seasonal.presents.colors.length]).getHex());
    }
  });

  it('lights the solar panel edge with a string of bulbs', () => {
    const { landmark } = seasonalLandmark();
    const bulbs = landmark.getObjectByName('light-string-bulbs');
    expect(bulbs).toBeDefined();
    expect(bulbs.count).toBeGreaterThan(4);
    const inverse = panelMatrix(look).invert();
    for (let i = 0; i < bulbs.count; i += 1) {
      const p = positionAt(bulbs, i).applyMatrix4(inverse);
      expect(Math.abs(p.x)).toBeLessThanOrEqual(look.panel.width / 2 + 1e-6);
      expect(Math.abs(p.y)).toBeLessThanOrEqual(look.panel.height / 2 + 1e-6);
    }
  });

  it('adds nothing with the season off', () => {
    const landmark = mergeByMaterial(buildDroneField(look), 'landmark:drone-field');
    activateDroneField(landmark, look, { fetchText: async () => lynxText });
    expect(landmark.getObjectByName('christmas-presents')).toBeUndefined();
    expect(landmark.getObjectByName('light-string-bulbs')).toBeUndefined();
  });
});

