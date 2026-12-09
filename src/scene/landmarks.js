import * as THREE from 'three';
import { config } from '../../shared/config.js';
import { mergeByMaterial } from './merge-by-material.js';
import { buildLighthouse, lighthouseColliders, activateLighthouse } from './zone-lighthouse.js';
import { buildDroneField, droneFieldColliders, activateDroneField } from './zone-drone-field.js';
import { buildFieldSchool, fieldSchoolColliders, activateFieldSchool } from './zone-field-school.js';
import { buildSeedGlobe, seedGlobeColliders, activateSeedGlobe } from './zone-seed-globe.js';
import { buildLogoField, logoFieldColliders, activateLogoField } from './zone-logo-field.js';
import { PROJECTOR_TITLE, projectorPlaceholder } from '../ui/copy.js';

// Landmarks built in code (Plan 2, Tasks 10 to 13b): each type's builder, colliders and optional
// activate hook (moving parts and late decorations, wired after the merge; it returns
// update(time) or nothing). Their looks live in config.zoneModels. Every zone's landmark is
// built here; zone 1's barn still stands in grey (createStandIn()) until its CC0 model loads.
// Every builder takes (look, { seasonal, ...options }) and every activate (landmark, look, seasonal),
// so a station's Christmas pieces live in its own module. seasonal is null with the season off.
export const BUILT = {
  'barn-lighthouse': {
    build: buildLighthouse,
    colliders: lighthouseColliders,
    activate: activateLighthouse,
  },
  'drone-field': {
    build: buildDroneField,
    colliders: droneFieldColliders,
    // activateDroneField's third argument is its options object (fetchText), so the season rides in it.
    activate: (landmark, look, seasonal) => activateDroneField(landmark, look, { seasonal }),
  },
  'field-school': { build: buildFieldSchool, colliders: fieldSchoolColliders, activate: activateFieldSchool },
  'seed-globe': { build: buildSeedGlobe, colliders: seedGlobeColliders, activate: activateSeedGlobe },
  'logo-field': {
    build: buildLogoField,
    colliders: logoFieldColliders,
    activate: (landmark, look, seasonal) =>
      activateLogoField(landmark, look, { projector: config.projector, titleText: PROJECTOR_TITLE, placeholder: projectorPlaceholder, seasonal }),
  },
};

// Grey stand-ins for parts that load as CC0 models: shown and solid until zone-dressing.js swaps
// the real model in (zone 1's barn), and left in place if the model fails to load. The roof is a
// 4-sided ConeGeometry on purpose: a peaked roof, not a round cone.
const STAND_INS = {
  'barn-lighthouse': {
    parts: [
      { geometry: () => new THREE.BoxGeometry(8, 5, 10), x: -2, y: 2.5, z: 0, yaw: 0 },
      { geometry: () => new THREE.ConeGeometry(6.4, 3, 4), x: -2, y: 6.5, z: 0, yaw: Math.PI / 4 },
    ],
    colliders: [{ type: 'box', x: -2, z: 0, halfX: 4, halfZ: 5, yaw: 0, yMin: 0, yMax: 5 }],
  },
};

export function createStandIn(type) {
  const standIn = STAND_INS[type];
  if (!standIn) return null;
  const group = new THREE.Group();
  group.name = `stand-in:${type}`;
  const material = new THREE.MeshStandardMaterial({ color: config.materials.landmark, roughness: 0.85 });
  group.userData.lightMaterials = [material];
  for (const part of standIn.parts) {
    const mesh = new THREE.Mesh(part.geometry(), material);
    mesh.position.set(part.x, part.y, part.z);
    mesh.rotation.y = part.yaw;
    group.add(mesh);
  }
  return group;
}

export function standInColliders(type) {
  return (STAND_INS[type]?.colliders ?? []).map((collider) => ({ ...collider }));
}

// One landmark per zone, built in code from BUILT and merged by material. Zone 1's barn stands
// in grey (createStandIn()) until zone-dressing.js swaps the real CC0 barn in (Task 7e).
export function createLandmark(type, seasonal = null) {
  const built = BUILT[type];
  if (!built) throw new Error(`Unknown landmark: ${type}`);
  const look = config.zoneModels[type];
  const landmark = mergeByMaterial(built.build(look, { seasonal }), `landmark:${type}`);
  const update = built.activate?.(landmark, look, seasonal);
  if (update) landmark.userData.update = update;
  return landmark;
}

// Collision shapes for each landmark, in landmark-local coordinates: x and z relative to the
// zone center, y relative to the sand. Each builder's colliders read the same look numbers it
// draws with, so the two never drift apart.
export function landmarkColliders(type) {
  const built = BUILT[type];
  if (!built) throw new Error(`Unknown landmark: ${type}`);
  return built.colliders(config.zoneModels[type]);
}
