import { describe, it, expect } from 'vitest';
import * as THREE from 'three';
import { config } from '../../shared/config.js';
import { loadModel } from '../../src/scene/models.js';
import { dressZone } from '../../src/scene/zone-dressing.js';
import { subSpheres, closestPointOnCollider } from '../../src/game/collision.js';
import { createBloomTarget, registerLights } from '../../src/scene/bloom-targets.js';
import { createLandmark, createStandIn } from '../../src/scene/landmarks.js';
import { withSeason } from '../../src/game/season.js';
import { fileLoader } from '../helpers/file-loader.js';

const ZONE = config.zones.find((zone) => zone.landmark === 'barn-lighthouse');
const DRESSING = config.zoneDressing['barn-lighthouse'];
// The barn decal's texture (Plan 4b): node has no image loader, so the tests hand in a blank one.
const loadTexture = () => new THREE.Texture();

// models.js caches its loaded template by key and ignores the loader argument on a cache hit, so
// pre-loading the real models here with the file loader means dressZone()'s own loadModel() calls
// (which always use the default, network loader) resolve from this same cache instead of trying
// to fetch over the network.
async function seedRealModels() {
  const loader = fileLoader();
  await Promise.all([
    loadModel('barn', config.models, loader),
    loadModel('fence', config.models, loader),
  ]);
}

async function buildRealColliders() {
  await seedRealModels();
  const colliders = [];
  await dressZone(new THREE.Scene(), ZONE, config, { colliders, greyColliders: [], loadTexture });
  return colliders;
}

describe('dressZone colliders, built from the real GLB models', () => {
  it('gives the barn a yawed box collider sized to its own unrotated footprint, not the turned model', async () => {
    const colliders = await buildRealColliders();

    const barnCollider = colliders.find((collider) => collider.type === 'box' && collider.yaw === DRESSING.barn.yaw);
    expect(barnCollider).toBeDefined();

    // Independently measure the same real, scaled barn model while it is unrotated (a fresh clone
    // from the now-warm cache, at the identity transform) so this assertion does not just restate
    // dressZone()'s own computation.
    const freshBarn = await loadModel('barn', config.models);
    const box = new THREE.Box3().setFromObject(freshBarn);
    const size = new THREE.Vector3();
    box.getSize(size);

    expect(Math.abs(barnCollider.halfX - size.x / 2)).toBeLessThanOrEqual(0.2);
    expect(Math.abs(barnCollider.halfZ - size.z / 2)).toBeLessThanOrEqual(0.2);

    // The barn's real footprint is not square (about 9.4 x 10, per the whole-branch review), so a
    // box that used the ROTATED model's larger axis-aligned bounds instead would fail the
    // assertions above by a wide margin: this is the case F1 fixes.
    expect(Math.abs(size.x - size.z)).toBeGreaterThan(0.1);
  });

  for (const piece of config.pieces.filter((candidate) => candidate.zone === ZONE.id)) {
    it(`piece ${piece.id} clears the real barn and fence colliders by pieceClearance`, async () => {
      const colliders = await buildRealColliders();

      const state = { position: { ...piece.position }, velocity: { x: 0, y: 0, z: 0 }, yaw: 0 };
      const spheres = subSpheres(state, config.collision);

      let worstGap = Infinity;
      let worstCollider = null;
      for (const sphere of spheres) {
        for (const collider of colliders) {
          const closest = closestPointOnCollider(sphere, collider);
          const distance = Math.hypot(sphere.x - closest.x, sphere.y - closest.y, sphere.z - closest.z);
          const gap = distance - sphere.radius;
          if (gap < worstGap) {
            worstGap = gap;
            worstCollider = collider;
          }
        }
      }

      const required = config.collision.pieceClearance;
      const message =
        `piece ${piece.id}: clearance ${worstGap.toFixed(3)} short of the required ${required} by ` +
        `${(required - worstGap).toFixed(3)}, nearest collider ${JSON.stringify(worstCollider)}`;
      expect(worstGap, message).toBeGreaterThanOrEqual(required);
    });
  }

  it('makes the real barn materials the zone lights once they load', async () => {
    await seedRealModels();
    const bloomTarget = createBloomTarget(config.bloom);
    await dressZone(new THREE.Scene(), ZONE, config, { colliders: [], greyColliders: [], bloomTarget, loadTexture });
    expect(bloomTarget.lights.length).toBeGreaterThan(0);
    for (const material of bloomTarget.lights) {
      expect(material.emissiveIntensity).toBe(0);
      expect(material.emissive.getHex()).not.toBe(0);
    }
  });

  it('swaps the grey barn stand-in for the real barn, keeping the lighthouse and its lights', async () => {
    await seedRealModels();
    const scene = new THREE.Scene();
    const bloomTarget = createBloomTarget(config.bloom);
    const lighthouse = createLandmark(ZONE.landmark);
    const standIn = createStandIn(ZONE.landmark);
    scene.add(lighthouse, standIn);
    registerLights(bloomTarget, [...lighthouse.userData.lightMaterials, ...standIn.userData.lightMaterials], config.bloom);
    const colliders = [];
    await dressZone(scene, ZONE, config, { colliders, greyColliders: [], bloomTarget, loadTexture });
    expect(scene.getObjectByName(`stand-in:${ZONE.landmark}`)).toBeUndefined();
    expect(scene.getObjectByName(`landmark:${ZONE.landmark}`)).toBe(lighthouse);
    for (const material of lighthouse.userData.lightMaterials) expect(bloomTarget.lights).toContain(material);
    for (const material of standIn.userData.lightMaterials) expect(bloomTarget.lights).not.toContain(material);
    // The silo's cylinder is gone: the barn and every fence post are boxes.
    expect(colliders.every((collider) => collider.type === 'box')).toBe(true);
  });

  it('hangs the Syngenta wordmark on the real barn, just off its long wall, inside its outline (Plan 4b)', async () => {
    await seedRealModels();
    const scene = new THREE.Scene();
    await dressZone(scene, ZONE, config, { colliders: [], greyColliders: [], loadTexture });
    const decal = scene.getObjectByName('barn-decal');
    const frame = scene.getObjectByName('barn-decal-frame');
    expect(decal.parent).toBe(frame);
    expect(frame.position.x).toBeCloseTo(ZONE.x + DRESSING.barn.x);
    expect(frame.position.z).toBeCloseTo(ZONE.z + DRESSING.barn.z);
    expect(frame.rotation.y).toBe(DRESSING.barn.yaw);
    expect(frame.scale.x).toBe(1);
    // The real barn's own outline (unrotated, at the origin): the decal sits just past its +x wall
    // and within its length and its wall height.
    const box = new THREE.Box3().setFromObject(await loadModel('barn', config.models));
    const { decal: look } = config.zoneModels['barn-lighthouse'];
    expect(decal.position.x).toBeGreaterThan(look.wall.x);
    expect(decal.position.x).toBeLessThan(box.max.x);
    expect(look.wall.halfLength).toBeLessThanOrEqual(Math.min(-box.min.z, box.max.z));
    expect(look.wall.top).toBeLessThan(box.max.y);
  });

  it('adds the barn snow cap and two light strings with the Christmas season on, and none with it off (Christmas Task 3)', async () => {
    await seedRealModels();
    const seasoned = withSeason(config, 'christmas');
    const scene = new THREE.Scene();
    const result = await dressZone(scene, ZONE, seasoned, { colliders: [], greyColliders: [], loadTexture });
    expect(scene.getObjectByName('barn-snow-cap')).toBeDefined();
    const strings = [];
    scene.traverse((child) => child.name === 'light-string' && strings.push(child));
    expect(strings).toHaveLength(2);
    expect(result.lightUpdates).toHaveLength(2);

    const plain = new THREE.Scene();
    const off = await dressZone(plain, ZONE, withSeason(config, null), { colliders: [], greyColliders: [], loadTexture });
    expect(plain.getObjectByName('barn-snow-cap')).toBeUndefined();
    expect(plain.getObjectByName('light-string')).toBeUndefined();
    expect(off.lightUpdates).toEqual([]);
  });

  it('hangs the wreath on the barn\'s front gable door with the season on, and not with it off (Christmas Task 7c)', async () => {
    await seedRealModels();
    const seasoned = withSeason(config, 'christmas');
    const scene = new THREE.Scene();
    await dressZone(scene, ZONE, seasoned, { colliders: [], greyColliders: [], loadTexture });
    const wreath = scene.getObjectByName('christmas-wreath');
    expect(wreath).toBeDefined();
    const decalFrame = scene.getObjectByName('barn-decal-frame');
    expect(wreath.parent.position.equals(decalFrame.position)).toBe(true);
    expect(wreath.parent.rotation.y).toBe(decalFrame.rotation.y);
    expect(wreath.getObjectByName('wreath-bow')).toBeDefined();
    // The doors in the barn's own frame: x about -2.35 to 2.24, y 0.23 to 2.84, front face at z 4.88.
    expect(wreath.position.z).toBeGreaterThan(4.8);
    expect(wreath.position.z).toBeLessThan(5.2);
    const box = new THREE.Box3().setFromObject(wreath);
    expect(box.min.x).toBeGreaterThan(-2.4);
    expect(box.max.x).toBeLessThan(2.3);
    expect(box.min.y).toBeGreaterThan(0.2);
    expect(box.max.y).toBeLessThan(2.9);

    const plain = new THREE.Scene();
    await dressZone(plain, ZONE, withSeason(config, null), { colliders: [], greyColliders: [], loadTexture });
    expect(plain.getObjectByName('christmas-wreath')).toBeUndefined();
  });

  it('keeps the bloom lights as they are: the bulbs register no bloom material', async () => {
    await seedRealModels();
    const seasoned = withSeason(config, 'christmas');
    const bloomTarget = createBloomTarget(config.bloom);
    await dressZone(new THREE.Scene(), ZONE, seasoned, { colliders: [], greyColliders: [], bloomTarget, loadTexture });
    const plainTarget = createBloomTarget(config.bloom);
    await dressZone(new THREE.Scene(), ZONE, withSeason(config, null), { colliders: [], greyColliders: [], bloomTarget: plainTarget, loadTexture });
    expect(bloomTarget.lights.length).toBe(plainTarget.lights.length);
  });

  it('shapes the cap as two sloped slabs on the roof line, their tops meeting above the ridge, the ridge bulbs touching the top', async () => {
    await seedRealModels();
    const seasoned = withSeason(config, 'christmas');
    const { barnCap, lights } = seasoned.seasonal;
    const scene = new THREE.Scene();
    await dressZone(scene, ZONE, seasoned, { colliders: [], greyColliders: [], loadTexture });
    scene.updateMatrixWorld(true);
    const group = scene.getObjectByName('dressed:barn-lighthouse');
    const baseY = group.children.find((c) => c.name === 'barn-cap-frame').position.y;
    const cap = scene.getObjectByName('barn-snow-cap');
    expect(cap.children).toHaveLength(2);
    const barn = await loadModel('barn', config.models, fileLoader());
    const box = new THREE.Box3().setFromObject(barn);
    const ridge = baseY + box.max.y;
    const eave = baseY + box.min.y + (box.max.y - box.min.y) * barnCap.eaveShare;
    const half = Math.min(box.max.x - box.min.x, box.max.z - box.min.z) / 2;
    const angle = Math.atan2(ridge - eave, half);

    // Each slab's bottom lies on the roof line: its centre is thickness / 2 along the normal
    // from the line, and its top edges meet at ridge + thickness * cos(angle).
    const tops = cap.children.map((slab) => new THREE.Box3().setFromObject(slab).max.y);
    for (const top of tops) expect(top).toBeCloseTo(ridge + barnCap.thickness * Math.cos(angle), 2);
    for (const slab of cap.children) {
      const rise = ridge - slab.getWorldPosition(new THREE.Vector3()).y;
      expect(rise).toBeGreaterThan(0);
    }

    const strings = [];
    scene.traverse((child) => child.name === 'light-string' && strings.push(child));
    const trim = strings[0].children[0];
    const ys = [];
    const m = new THREE.Matrix4();
    for (let i = 0; i < trim.count; i += 1) {
      trim.getMatrixAt(i, m);
      ys.push(new THREE.Vector3().setFromMatrixPosition(m).y);
    }
    const ridgeBulbY = Math.max(...ys);
    expect(Math.abs(ridgeBulbY - lights.radius - Math.max(...tops))).toBeLessThanOrEqual(0.05);
    expect(Math.min(...ys)).toBeLessThan(eave);
  });
});
