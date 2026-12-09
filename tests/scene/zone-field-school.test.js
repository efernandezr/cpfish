import { describe, it, expect, vi, beforeAll, afterAll } from 'vitest';
import * as THREE from 'three';
import { config } from '../../shared/config.js';
import { floorHeight } from '../../src/game/tank.js';
import { loadModel } from '../../src/scene/models.js';
import { placeZoneModel } from '../../src/scene/zone-dressing.js';
import { createEnvironment } from '../../src/scene/environment.js';
import { buildFieldSchool, fieldSchoolColliders } from '../../src/scene/zone-field-school.js';
import { createLandmark, landmarkColliders } from '../../src/scene/landmarks.js';
import { fileLoader } from '../helpers/file-loader.js';
import { boxOf, eachVertex, worstGap } from '../helpers/zone-test-helpers.js';
import { fakeDocument } from '../helpers/fake-canvas.js';
import { SEASON_COPY } from '../../src/ui/copy.js';

const look = config.zoneModels['field-school'];
const { model } = look;
const zone = config.zones.find((candidate) => candidate.landmark === 'field-school');
const INSIDE = ['school-chalkboard-frame', 'school-chalkboard', 'school-chalk', 'school-benches'];
const PARTS = [...INSIDE, 'school-signposts', 'school-sign-1', 'school-sign-2', 'school-sign-3'];
const cos = Math.cos(model.yaw);
const sin = Math.sin(model.yaw);

// A point in the barn's own frame (open side +Z, back wall -Z), in the zone's frame, and back.
const fromBarn = (bx, y, bz) => ({ x: model.x + bx * cos + bz * sin, y, z: model.z - bx * sin + bz * cos });
function toBarn(p) {
  const dx = p.x - model.x;
  const dz = p.z - model.z;
  return { x: dx * cos - dz * sin, y: p.y, z: dx * sin + dz * cos };
}

describe('buildFieldSchool', () => {
  it('names every part and lights the chalkboard on bloom', () => {
    const school = buildFieldSchool(look);
    expect(school.name).toBe('field-school');
    for (const name of PARTS) expect(school.getObjectByName(name), name).toBeDefined();
    expect(school.userData.lightMaterials).toContain(school.getObjectByName('school-chalkboard').material);
  });

  it('stands the Flagship University sign on the barn s ridge (Plan 4h)', () => {
    const school = buildFieldSchool(look);
    const sign = school.getObjectByName('school-sign');
    expect(sign).toBeDefined();
    expect(sign.position.y).toBe(model.height);
  });

  it('keeps the chalkboard and the benches inside the barn, the board at the back facing the open side', () => {
    const school = buildFieldSchool(look);
    for (const name of INSIDE) {
      eachVertex(school.getObjectByName(name), (p) => {
        const b = toBarn(p);
        expect(Math.abs(b.x), name).toBeLessThan(model.width / 2 - model.wall);
        expect(b.z, name).toBeGreaterThan(-model.length / 2 + model.wall - 1e-6);
        expect(b.z, name).toBeLessThan(model.length / 2);
        expect(b.y, name).toBeLessThan(model.eave);
      });
    }
    const center = (name) => toBarn(boxOf(school.getObjectByName(name)).getCenter(new THREE.Vector3()));
    expect(center('school-chalkboard').z).toBeLessThan(center('school-benches').z);
    expect(center('school-chalk').z).toBeGreaterThan(center('school-chalkboard').z);
  });

  it('puts one signpost beside each trial plot', () => {
    const school = buildFieldSchool(look);
    look.crops.forEach((plot, i) => {
      const sign = boxOf(school.getObjectByName(`school-sign-${i + 1}`)).getCenter(new THREE.Vector3());
      expect(Math.abs(sign.z - (plot.origin.z + ((plot.rows - 1) * plot.rowGap) / 2))).toBeLessThan(0.3);
      expect(Math.abs(sign.x - look.signs.x)).toBeLessThan(0.3);
    });
  });
});

describe('the Christmas pieces (Task 7e)', () => {
  const seasonal = config.christmas;
  const withCopy = { ...seasonal, chalkboard: SEASON_COPY.christmas.chalkboard };

  it('writes the season text on the board in chalk, replacing the chalk marks', () => {
    const { doc, calls } = fakeDocument();
    const school = buildFieldSchool(look, { doc, seasonal: withCopy });
    expect(calls.fillText.map((c) => c.text)).toContain(SEASON_COPY.christmas.chalkboard);
    expect(school.getObjectByName('school-chalk-text')).toBeDefined();
    expect(school.getObjectByName('school-chalk')).toBeUndefined();
  });

  it('keeps today s board without the season', () => {
    const { doc, calls } = fakeDocument();
    const school = buildFieldSchool(look, { doc });
    expect(calls.fillText.map((c) => c.text)).not.toContain(SEASON_COPY.christmas.chalkboard);
    expect(school.getObjectByName('school-chalk')).toBeDefined();
    expect(school.getObjectByName('school-chalk-text')).toBeUndefined();
    expect(school.getObjectByName('christmas-stockings')).toBeUndefined();
  });

  it('falls back to the chalk marks when there is no canvas', () => {
    const school = buildFieldSchool(look, { doc: null, seasonal: withCopy });
    expect(school.getObjectByName('school-chalk')).toBeDefined();
  });

  it('hangs one stocking per count from the open front s top beam, inside the classroom', () => {
    const school = buildFieldSchool(look, { doc: null, seasonal });
    const stockings = school.getObjectByName('school-classroom').getObjectByName('christmas-stockings');
    expect(stockings).toBeDefined();
    // 3 boxes per stocking (leg, foot, cuff), 24 vertices each.
    expect(stockings.geometry.attributes.position.count).toBe(seasonal.stockings.count * 3 * 24);
    const box = boxOf(stockings);
    expect(box.max.y).toBeLessThanOrEqual(look.model.eave);
    expect(box.max.y - box.min.y).toBeGreaterThanOrEqual(seasonal.stockings.height);
    eachVertex(stockings, (p) => {
      const b = toBarn(p);
      expect(Math.abs(b.x)).toBeLessThan(model.width / 2);
      expect(b.z).toBeLessThan(model.length / 2);
      expect(b.z).toBeGreaterThan(model.length / 2 - model.wall - 0.5);
    });
  });
});

describe('fieldSchoolColliders', () => {
  const colliders = fieldSchoolColliders(look);

  it('makes the whole barn one solid box, turned with the barn (the open side has a center post)', () => {
    expect(colliders).toHaveLength(1);
    for (const collider of colliders) {
      expect(collider.type).toBe('box');
      expect(collider.yaw).toBeCloseTo(model.yaw);
    }
  });

  it('stops the sub at the open side too: the post in the opening leaves no free way in', () => {
    expect(worstGap(fromBarn(0, model.eave / 2, model.length / 2 + 3), colliders, model.yaw)).toBeGreaterThan(0);
    expect(worstGap(fromBarn(0, model.eave / 2, model.length / 2 - model.wall / 2), colliders, model.yaw)).toBeLessThan(0);
  });

  it('stops the sub at the back wall, a side wall and the roof', () => {
    expect(worstGap(fromBarn(0, model.eave / 2, -model.length / 2 + model.wall / 2), colliders)).toBeLessThan(0);
    expect(worstGap(fromBarn(model.width / 2 - model.wall / 2, model.eave / 2, 0), colliders)).toBeLessThan(0);
    expect(worstGap(fromBarn(0, (model.eave + model.height) / 2, 0), colliders)).toBeLessThan(0);
  });
});

describe('the real open barn', () => {
  it('matches the configured size, and its own +Z side has a post in the middle of the opening', async () => {
    const barn = await loadModel(model.key, config.models, fileLoader());
    const size = new THREE.Box3().setFromObject(barn).getSize(new THREE.Vector3());
    expect(Math.abs(size.z - model.length)).toBeLessThanOrEqual(0.2);
    expect(Math.abs(size.x - model.width)).toBeLessThanOrEqual(0.2);
    expect(Math.abs(size.y - model.height)).toBeLessThanOrEqual(0.2);
    barn.updateMatrixWorld(true);
    const from = new THREE.Vector3(0, model.eave / 2, 0);
    const hits = (direction) => new THREE.Raycaster(from, direction, 0, model.length).intersectObject(barn, true);
    expect(hits(new THREE.Vector3(0, 0, 1)).length).toBeGreaterThan(0);
    expect(hits(new THREE.Vector3(0, 0, -1)).length).toBeGreaterThan(0);
    expect(hits(new THREE.Vector3(1, 0, 0)).length).toBeGreaterThan(0);
  });

  it('is placed on the sand at its spot, turned by its yaw', async () => {
    await loadModel(model.key, config.models, fileLoader());
    const scene = new THREE.Scene();
    const barn = await placeZoneModel(scene, zone, model, config);
    expect(scene.getObjectByName('model:field-school')).toBe(barn);
    const x = zone.x + model.x;
    const z = zone.z + model.z;
    expect(barn.position.x).toBeCloseTo(x);
    expect(barn.position.z).toBeCloseTo(z);
    expect(barn.position.y).toBeCloseTo(floorHeight(x, z, config.floor) - 0.2);
    expect(barn.rotation.y).toBeCloseTo(model.yaw);
  });

  it('leaves grey boxes where the walls are when the model cannot load', async () => {
    const warn = vi.spyOn(console, 'warn').mockImplementation(() => {});
    const broken = { ...config, models: { ...config.models, missingBarn: { url: '/models/missing.glb', length: 11 } } };
    const scene = new THREE.Scene();
    const result = await placeZoneModel(scene, zone, { ...model, key: 'missingBarn' }, broken, { colliders: fieldSchoolColliders(look) });
    expect(result).toBeNull();
    expect(scene.getObjectByName('stand-in:field-school').children).toHaveLength(1);
    expect(warn).toHaveBeenCalled();
    warn.mockRestore();
  });
});

describe('the dressed field school in the tank', () => {
  it('merges the furniture by material and matches its colliders', () => {
    const landmark = createLandmark('field-school');
    const meshes = landmark.children.filter((child) => child.isMesh);
    expect(meshes.length).toBe(new Set(meshes.map((mesh) => mesh.material)).size);
    const furniture = meshes.filter((mesh) => mesh.material.name.startsWith('field-school-'));
    expect(furniture.length).toBeGreaterThan(0);
    expect(furniture.length).toBeLessThanOrEqual(2);
    expect(landmarkColliders('field-school')).toEqual(fieldSchoolColliders(look));
  });

  it('keeps the sign s lit parts by name after the merge and animates them (Plan 4h)', () => {
    const landmark = createLandmark('field-school');
    for (const name of ['sign-band', 'sign-cloud', 'sign-arrow', 'sign-bulbs']) expect(landmark.getObjectByName(name), name).toBeDefined();
    for (const name of ['sign-pole', 'sign-backing']) expect(landmark.getObjectByName(`landmark:field-school:${name}`), name).toBeDefined();
    expect(landmark.userData.update).toBeTypeOf('function');
    expect(() => landmark.userData.update(1)).not.toThrow();
  });
});

describe('the props around the field school', () => {
  let warn;
  // The environment's other GLB and SVG loads fail in node and warn; expected here.
  beforeAll(() => {
    warn = vi.spyOn(console, 'warn').mockImplementation(() => {});
  });
  afterAll(() => warn.mockRestore());

  it('keeps kelp, rocks and the reef out of its open side and plots', () => {
    const scene = new THREE.Scene();
    createEnvironment(scene, config);
    const areas = (look.avoid ?? []).map((area) => ({ x: zone.x + area.x, z: zone.z + area.z, radius: area.radius }));
    expect(areas.length).toBeGreaterThan(0);
    // A kelp blade stands up to 0.4 (kelp.js CLUMP_SPREAD) from its clump's scatter point.
    const props = [
      { name: 'kelp', slack: 0.4 },
      { name: 'rocks', slack: 0 },
      { name: 'branch-coral', slack: 0 },
      { name: 'tube-coral', slack: 0 },
      { name: 'starfish', slack: 0 },
    ];
    const matrix = new THREE.Matrix4();
    const at = new THREE.Vector3();
    for (const { name, slack } of props) {
      const mesh = scene.getObjectByName(name);
      expect(mesh?.isInstancedMesh, name).toBe(true);
      for (let i = 0; i < mesh.count; i += 1) {
        mesh.getMatrixAt(i, matrix);
        at.setFromMatrixPosition(matrix);
        for (const area of areas) {
          expect(Math.hypot(at.x - area.x, at.z - area.z), `${name} ${i}`).toBeGreaterThanOrEqual(area.radius - slack);
        }
      }
    }
  });
});
