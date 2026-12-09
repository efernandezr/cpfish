import { describe, it, expect, vi } from 'vitest';
import * as THREE from 'three';
import { config } from '../../shared/config.js';
import { buildLighthouse, lighthouseColliders } from '../../src/scene/zone-lighthouse.js';
import { createLandmark, landmarkColliders, createStandIn, standInColliders } from '../../src/scene/landmarks.js';
import { createEnvironment } from '../../src/scene/environment.js';
import { boxOf, worstOutside } from '../helpers/zone-test-helpers.js';

const look = config.zoneModels['barn-lighthouse'];
const SOLID = [
  'lighthouse-rock',
  'lighthouse-tower',
  'lighthouse-bands',
  'lighthouse-windows',
  'lighthouse-gallery',
  'lighthouse-railing',
  'lighthouse-lantern-frame',
  'lighthouse-glass',
  'lighthouse-lamp',
  'lighthouse-roof',
];
const towerTop = look.base.height + look.tower.height;
const lampY = towerTop + look.gallery.thickness + look.lantern.height / 2;
const top = towerTop + look.gallery.thickness + look.lantern.height + look.lantern.roofHeight + look.lantern.finial;

function solidBox(lighthouse) {
  const box = new THREE.Box3();
  for (const name of SOLID) box.union(boxOf(lighthouse.getObjectByName(name)));
  return box;
}

describe('buildLighthouse', () => {
  it('names every part', () => {
    const lighthouse = buildLighthouse(look);
    expect(lighthouse.name).toBe('lighthouse');
    for (const name of [...SOLID, 'lighthouse-beam']) expect(lighthouse.getObjectByName(name), name).toBeDefined();
  });

  it('stands at look.at, from the sunk rock base up to the finial', () => {
    const box = solidBox(buildLighthouse(look));
    expect(box.min.y).toBeCloseTo(-look.base.sink, 1);
    expect(box.max.y).toBeCloseTo(top, 1);
    const center = box.getCenter(new THREE.Vector3());
    expect(Math.abs(center.x - look.at.x)).toBeLessThan(0.3);
    expect(Math.abs(center.z - look.at.z)).toBeLessThan(0.3);
  });

  it('tapers the white tower and rings it with red bands', () => {
    const lighthouse = buildLighthouse(look);
    const tower = boxOf(lighthouse.getObjectByName('lighthouse-tower')).getSize(new THREE.Vector3());
    expect(tower.x).toBeCloseTo(2 * look.tower.bottomRadius, 1);
    expect(tower.y).toBeCloseTo(look.tower.height, 1);
    const bands = lighthouse.getObjectByName('lighthouse-bands').geometry.attributes.color;
    const red = new THREE.Color(look.colors.band);
    expect(bands.getX(0)).toBeCloseTo(red.r);
    expect(bands.getY(0)).toBeCloseTo(red.g);
  });

  it('keeps a warm lamp lit and lights the windows and the lantern glass on bloom', () => {
    const lighthouse = buildLighthouse(look);
    const lamp = lighthouse.getObjectByName('lighthouse-lamp').material;
    expect(lamp.emissiveIntensity).toBeCloseTo(look.lamp.glow);
    expect(lighthouse.userData.lightMaterials).not.toContain(lamp);
    expect(lighthouse.userData.lightMaterials).toContain(lighthouse.getObjectByName('lighthouse-windows').material);
    const glass = lighthouse.getObjectByName('lighthouse-glass').material;
    expect(lighthouse.userData.lightMaterials).toContain(glass);
    expect(glass.transparent).toBe(true);
    expect(glass.depthWrite).toBe(false);
  });

  it('casts a soft additive beam from the lamp, marked as a moving part', () => {
    const beam = buildLighthouse(look).getObjectByName('lighthouse-beam');
    expect(beam.userData.moving).toBe(true);
    expect(beam.material.blending).toBe(THREE.AdditiveBlending);
    expect(beam.material.depthWrite).toBe(false);
    expect(beam.position.x).toBeCloseTo(look.at.x);
    expect(beam.position.y).toBeCloseTo(lampY);
    expect(beam.position.z).toBeCloseTo(look.at.z);
    beam.geometry.computeBoundingBox();
    expect(beam.geometry.boundingBox.max.z).toBeGreaterThan(look.beam.length * 0.95);
  });
});

describe('lighthouseColliders', () => {
  it('makes the rock base and the tower solid, and covers every solid part', () => {
    const colliders = lighthouseColliders(look);
    expect(colliders.map((c) => c.type)).toEqual(['cylinder', 'cylinder']);
    for (const c of colliders) {
      expect(c.x).toBeCloseTo(look.at.x);
      expect(c.z).toBeCloseTo(look.at.z);
    }
    expect(colliders[1].yMax).toBeCloseTo(top);
    const lighthouse = buildLighthouse(look);
    for (const name of SOLID) expect(worstOutside(lighthouse.getObjectByName(name), colliders), name).toBeLessThanOrEqual(0.05);
  });
});

describe('the barn stand-in', () => {
  it('stands in grey for the barn until its model loads, with a box collider', () => {
    const standIn = createStandIn('barn-lighthouse');
    expect(standIn.name).toBe('stand-in:barn-lighthouse');
    expect(standIn.userData.lightMaterials).toHaveLength(1);
    expect(standInColliders('barn-lighthouse')).toEqual([{ type: 'box', x: -2, z: 0, halfX: 4, halfZ: 5, yaw: 0, yMin: 0, yMax: 5 }]);
    expect(createStandIn('no-such-landmark')).toBeNull();
    expect(standInColliders('no-such-landmark')).toEqual([]);
  });
});

describe('the dressed lighthouse in the tank', () => {
  it('merges to one mesh per material, keeps the beam apart, and matches its colliders', () => {
    const landmark = createLandmark('barn-lighthouse');
    expect(landmark.name).toBe('landmark:barn-lighthouse');
    const fixed = landmark.children.filter((child) => child.isMesh && !child.userData.moving);
    expect(fixed.length).toBe(new Set(fixed.map((mesh) => mesh.material)).size);
    expect(fixed.length).toBeLessThanOrEqual(4);
    expect(landmark.getObjectByName('lighthouse-beam')).toBeDefined();
    expect(landmark.userData.lightMaterials).toHaveLength(2);
    expect(landmarkColliders('barn-lighthouse')).toEqual(lighthouseColliders(look));
  });

  it('turns the beam once per beam.periodSec of tank time, and holds it while time stands still', () => {
    const landmark = createLandmark('barn-lighthouse');
    const beam = landmark.getObjectByName('lighthouse-beam');
    landmark.userData.update(look.beam.periodSec / 4);
    expect(beam.rotation.y).toBeCloseTo(Math.PI / 2);
    landmark.userData.update(look.beam.periodSec / 4);
    expect(beam.rotation.y).toBeCloseTo(Math.PI / 2);
    landmark.userData.update(look.beam.periodSec * 1.5);
    expect(beam.rotation.y).toBeCloseTo(Math.PI);
  });

  it('turns with the environment update, which the game drives with the tank time', () => {
    const warn = vi.spyOn(console, 'warn').mockImplementation(() => {});
    const scene = new THREE.Scene();
    const environment = createEnvironment(scene, config);
    environment.update(look.beam.periodSec / 2, 0);
    const beam = scene.getObjectByName('landmark:barn-lighthouse').getObjectByName('lighthouse-beam');
    expect(beam.rotation.y).toBeCloseTo(Math.PI);
    expect(scene.getObjectByName('stand-in:barn-lighthouse')).toBeDefined();
    warn.mockRestore();
  });
});

describe('the barn mark stays clear of kelp (Plan 4b Task 7b, Stop B1)', () => {
  it('declares a clearance disc in front of the decal wall', () => {
    expect(look.avoid).toEqual(expect.arrayContaining([expect.objectContaining({ x: 6.7, z: -3.7, radius: 7 })]));
  });

  it('keeps every kelp clump and rock out of the disc', () => {
    const warn = vi.spyOn(console, 'warn').mockImplementation(() => {});
    const zone = config.zones.find((z) => z.landmark === 'barn-lighthouse');
    const discs = look.avoid.map((area) => ({ x: zone.x + area.x, z: zone.z + area.z, radius: area.radius }));
    const scene = new THREE.Scene();
    createEnvironment(scene, config);
    const matrix = new THREE.Matrix4();
    const at = new THREE.Vector3();
    let checked = 0;
    for (const name of ['kelp', 'rocks']) {
      const mesh = scene.getObjectByName(name);
      expect(mesh?.isInstancedMesh, name).toBe(true);
      for (let i = 0; i < mesh.count; i += 1) {
        mesh.getMatrixAt(i, matrix);
        at.setFromMatrixPosition(matrix);
        for (const disc of discs) {
          expect(Math.hypot(at.x - disc.x, at.z - disc.z), `${name} ${i}`).toBeGreaterThanOrEqual(disc.radius);
        }
        checked += 1;
      }
    }
    expect(checked).toBeGreaterThan(0);
    warn.mockRestore();
  });
});

describe('Christmas snow cap', () => {
  const cap = config.christmas.lighthouseCap;
  const lanternTop = towerTop + look.gallery.thickness + look.lantern.height;
  const roofTop = lanternTop + look.lantern.roofHeight;

  it('adds a cap standing on the lantern top and covering the roof when the season sets one', () => {
    const part = buildLighthouse(look, { seasonal: { lighthouseCap: cap } }).getObjectByName('lighthouse-snow-cap');
    expect(part).toBeDefined();
    const box = boxOf(part);
    expect(box.min.y).toBeCloseTo(lanternTop, 2);
    expect(box.max.y).toBeCloseTo(roofTop + cap.thickness, 2);
    const roof = boxOf(buildLighthouse(look, { seasonal: { lighthouseCap: cap } }).getObjectByName('lighthouse-roof'));
    expect(box.max.x - box.min.x).toBeGreaterThan(roof.max.x - roof.min.x);
  });

  it('has no cap with the season off', () => {
    expect(buildLighthouse(look).getObjectByName('lighthouse-snow-cap')).toBeUndefined();
    expect(buildLighthouse(look, { seasonal: { lighthouseCap: null } }).getObjectByName('lighthouse-snow-cap')).toBeUndefined();
  });
});

describe('Christmas beam', () => {
  const { beam: season } = config.christmas;
  const beamHex = (landmark) => landmark.getObjectByName('lighthouse-beam').material.uniforms.uColor.value.getHex();

  it('swaps the beam colour between the season colours every swapSec of tank time', () => {
    const landmark = createLandmark('barn-lighthouse', { beam: season });
    landmark.userData.update(0);
    expect(beamHex(landmark)).toBe(season.colors[0]);
    landmark.userData.update(season.swapSec);
    expect(beamHex(landmark)).toBe(season.colors[1]);
    landmark.userData.update(season.swapSec * 2);
    expect(beamHex(landmark)).toBe(season.colors[0]);
  });

  it('keeps today\'s colour with the season off', () => {
    const landmark = createLandmark('barn-lighthouse');
    landmark.userData.update(season.swapSec);
    expect(beamHex(landmark)).toBe(look.colors.beam);
  });
});
