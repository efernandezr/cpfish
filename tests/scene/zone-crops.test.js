import { describe, it, expect, vi, beforeAll, afterAll } from 'vitest';
import * as THREE from 'three';
import { config } from '../../shared/config.js';
import { createEnvironment } from '../../src/scene/environment.js';
import { landmarkColliders } from '../../src/scene/landmarks.js';
import { plantZoneFields } from '../../src/scene/zone-fields.js';
import { createBloomTarget, applyBloom } from '../../src/scene/bloom-targets.js';
import { outside } from '../helpers/zone-test-helpers.js';

const field = (origin, extra = {}) => ({ origin, rows: 2, perRow: 3, spacing: 1, rowGap: 1, ...extra });
const testZone = { id: 99, landmark: 'test', x: 10, z: 20 };

describe('plantZoneFields', () => {
  const uTime = { value: 0 };

  it('plants nothing for a look without crops', () => {
    expect(plantZoneFields(testZone, {}, config, { uTime, target: createBloomTarget(config.bloom) })).toEqual([]);
    expect(plantZoneFields(testZone, undefined, config, { uTime, target: createBloomTarget(config.bloom) })).toEqual([]);
  });

  it('plants one field on the zone growth uniform', () => {
    const target = createBloomTarget(config.bloom);
    const [crop] = plantZoneFields(testZone, { crops: field({ x: 0, z: 0 }) }, config, { uTime, target });
    expect(crop.name).toBe('crop-field:test');
    expect(crop.count).toBe(6);
    expect(crop.userData.growth).toBe(target.growth);
  });

  it('plants a list of fields, each with its own starting growth, all taken to full height by the bloom', () => {
    const target = createBloomTarget(config.bloom);
    const crops = [field({ x: 0, z: 0 }, { growth: 0.5 }), field({ x: 0, z: 5 }, { growth: 0.8 })];
    const fields = plantZoneFields(testZone, { crops }, config, { uTime, target });
    expect(fields.map((f) => f.name)).toEqual(['crop-field:test:1', 'crop-field:test:2']);
    expect(fields.map((f) => f.userData.growth.value)).toEqual([0.5, 0.8]);
    applyBloom(target, 1, config.bloom);
    for (const f of fields) expect(f.userData.growth.value).toBeCloseTo(1);
    applyBloom(target, 0, config.bloom);
    expect(fields.map((f) => f.userData.growth.value)).toEqual([0.5, 0.8]);
  });

  it('skips spots inside a local avoid circle', () => {
    const target = createBloomTarget(config.bloom);
    const crops = field({ x: 0, z: 0 }, { avoid: [{ x: 0, z: 0, radius: 0.5 }] });
    const [crop] = plantZoneFields(testZone, { crops }, config, { uTime, target });
    expect(crop.count).toBe(5);
  });

  it('draws a field with plantScale that much larger than the shared crop size', () => {
    const target = createBloomTarget(config.bloom);
    const [plain] = plantZoneFields(testZone, { crops: field({ x: 0, z: 0 }) }, config, { uTime, target });
    const [large] = plantZoneFields(testZone, { crops: field({ x: 0, z: 0 }, { plantScale: 1.25 }) }, config, { uTime, target });
    const scaleOf = (mesh) => {
      const matrix = new THREE.Matrix4();
      mesh.getMatrixAt(0, matrix);
      const scale = new THREE.Vector3();
      matrix.decompose(new THREE.Vector3(), new THREE.Quaternion(), scale);
      return scale.y;
    };
    expect(scaleOf(plain)).toBeCloseTo(config.environment.crop.height);
    expect(scaleOf(large)).toBeCloseTo(config.environment.crop.height * 1.25);
  });
});

// Code-built zones with crops in their look (zone 1 plants its field in zone-dressing.js).
const cropZones = config.zones.filter((zone) => config.zoneModels[zone.landmark]?.crops);

describe('zone crop fields in the tank', () => {
  let scene;
  let environment;
  let warn;

  beforeAll(() => {
    warn = vi.spyOn(console, 'warn').mockImplementation(() => {});
    scene = new THREE.Scene();
    environment = createEnvironment(scene, config);
  });

  afterAll(() => warn.mockRestore());

  it('covers at least one code-built zone', () => {
    expect(cropZones.length).toBeGreaterThan(0);
  });

  const fieldsOf = (zone) => scene.children.filter((child) => child.name.startsWith(`crop-field:${zone.landmark}`));

  for (const zone of cropZones) {
    it(`zone ${zone.id} (${zone.landmark}) grows every field to full height on bloom and back`, () => {
      const fields = fieldsOf(zone);
      expect(fields.length).toBe([].concat(config.zoneModels[zone.landmark].crops).length);
      const before = fields.map((f) => f.userData.growth.value);
      for (const value of before) expect(value).toBeLessThan(1);
      environment.setBloom(zone.id, 1);
      for (const f of fields) expect(f.userData.growth.value).toBeCloseTo(1);
      environment.setBloom(zone.id, 0);
      expect(fields.map((f) => f.userData.growth.value)).toEqual(before);
    });

    it(`zone ${zone.id} (${zone.landmark}) plants no crop inside a ground-level landmark collider or near its piece`, () => {
      const cropHeight = config.environment.crop.height;
      const ground = landmarkColliders(zone.landmark)
        .filter((c) => (c.type === 'sphere' ? c.y - c.radius : c.yMin) < cropHeight)
        .map((c) => ({ ...c, x: zone.x + c.x, z: zone.z + c.z }));
      const piece = config.pieces.find((candidate) => candidate.zone === zone.id);
      const matrix = new THREE.Matrix4();
      const position = new THREE.Vector3();
      for (const f of fieldsOf(zone)) {
        for (let i = 0; i < f.count; i += 1) {
          f.getMatrixAt(i, matrix);
          position.setFromMatrixPosition(matrix);
          // Checked on the sand's plane: y is set to each collider's own bottom.
          for (const c of ground) {
            const bottom = c.type === 'sphere' ? c.y : c.yMin;
            expect(outside({ x: position.x, y: bottom, z: position.z }, c)).toBeGreaterThan(0.3);
          }
          expect(Math.hypot(position.x - piece.position.x, position.z - piece.position.z)).toBeGreaterThanOrEqual(
            config.environment.pieceAvoidRadius,
          );
        }
      }
    });
  }
});
