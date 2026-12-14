import * as THREE from 'three';
import { floorHeight } from '../game/tank.js';
import { mulberry32, scatter, cluster } from '../game/scatter.js';
import { createFloorMaterial } from './floor-material.js';
import { createLandmark, landmarkColliders, createStandIn, standInColliders } from './landmarks.js';
import { createWater } from './water.js';
import { createAquarium } from './aquarium.js';
import { createGlassStickers } from './glass-stickers.js';
import { dressZone, placeZoneModel } from './zone-dressing.js';
import { createBloomTarget, registerLights, registerGrowth, applyBloom } from './bloom-targets.js';
import { plantZoneFields } from './zone-fields.js';
import { createLogoPlants } from './logo-plants.js';
import { createKelp } from './kelp.js';
import { createChristmasTree } from './christmas-tree.js';
import { createReef } from './reef.js';
import { createThankYouBoard } from './thank-you-board.js';
import { THANKS_COPY } from '../ui/copy.js';
import { createLandmarkShadows } from './landmark-shadows.js';
import { createMarineSnow } from './marine-snow.js';

// Converts one landmark-local collider (from landmarkColliders()) to world coordinates: x and z
// offset by the zone center, y offset by the sand height under the landmark.
function placeCollider(local, zone, groundY) {
  switch (local.type) {
    case 'cylinder':
      return {
        type: 'cylinder',
        x: zone.x + local.x,
        z: zone.z + local.z,
        radius: local.radius,
        yMin: groundY + local.yMin,
        yMax: groundY + local.yMax,
      };
    case 'box':
      return {
        type: 'box',
        x: zone.x + local.x,
        z: zone.z + local.z,
        halfX: local.halfX,
        halfZ: local.halfZ,
        yaw: local.yaw,
        yMin: groundY + local.yMin,
        yMax: groundY + local.yMax,
      };
    case 'sphere':
      return { type: 'sphere', x: zone.x + local.x, y: groundY + local.y, z: zone.z + local.z, radius: local.radius };
    default:
      throw new Error(`Unknown collider type: ${local.type}`);
  }
}

// The tank's surroundings: water, light, sand with caustics, rocks, kelp, bubbles, landmarks.
export function createEnvironment(scene, config, { doc = globalThis.document } = {}) {
  const { tank, floor, render, environment, zones, pieces, sub, lighting, materials, kelp: kelpConfig, water: waterConfig } = config;
  const rng = mulberry32(environment.seed);
  const colliders = [];

  // Fog blends distant sand, walls and surface into the water color.
  scene.fog = new THREE.FogExp2(new THREE.Color(render.fogColor), render.fogDensity);
  scene.background = new THREE.Color(render.fogColor);

  scene.add(new THREE.HemisphereLight(lighting.hemisphereSky, lighting.hemisphereGround, lighting.hemisphereIntensity));
  const sun = new THREE.DirectionalLight(lighting.sunColor, lighting.sunIntensity);
  sun.position.set(lighting.sunPosition.x, lighting.sunPosition.y, lighting.sunPosition.z);
  scene.add(sun);

  const water = createWater(scene, config);
  const aquarium = createAquarium(scene, config);
  scene.add(createGlassStickers(tank, config.stickers, { doc }).group);

  const floorMaterial = createFloorMaterial(render, sun.position, lighting.warmGlow);
  scene.add(createFloorMesh(tank, floor, floorMaterial));
  scene.add(createLandmarkShadows(zones, environment.landmarkShadow, floor, { doc }));

  // Keep props off the spawn point, away from the pieces, and clear of every landmark's
  // footprint, so pieces stay findable up close and nothing grows inside a zone.
  const spawnAvoid = { x: sub.spawn.x, z: sub.spawn.z, radius: environment.spawnAvoidRadius };
  const pieceAvoid = pieces.map((piece) => ({ x: piece.position.x, z: piece.position.z, radius: environment.pieceAvoidRadius }));
  const zoneAvoid = zones.map((zone) => ({ x: zone.x, z: zone.z, radius: environment.landmarkClearance }));
  // Extra areas a zone look keeps clear (config.zoneModels[type].avoid, in the zone's frame), such
  // as the field school's open side and plots.
  const zoneModelAvoid = zones.flatMap((zone) =>
    (config.zoneModels[zone.landmark]?.avoid ?? []).map((area) => ({ x: zone.x + area.x, z: zone.z + area.z, radius: area.radius })),
  );
  // The thank-you board (spec 2026-12-14): kept clear like a landmark, by its footprint's half
  // diagonal plus the sub's radius.
  const boardCfg = config.thankBoard;
  const boardAvoid = {
    x: boardCfg.position.x,
    z: boardCfg.position.z,
    radius: Math.hypot(boardCfg.size.width / 2 + boardCfg.size.plankOverhang, boardCfg.size.depth / 2) + config.collision.subSphereRadius,
  };
  const avoid = [spawnAvoid, ...pieceAvoid, ...zoneAvoid, ...zoneModelAvoid];
  const bounds = {
    halfWidth: tank.halfWidth - tank.wallMargin,
    halfDepth: tank.halfDepth - tank.wallMargin,
    avoid,
  };
  // The board is not in the rocks' avoid list on purpose: an extra rejection would re-deal the
  // seeded layout of every rock after it (and the egg and piece clearances). Instead createRocks
  // draws for every spot as before and hides and un-collides any rock on the board's footprint.
  // A rock's own scatter point can end up well inside its collider (see createRocks()), so rocks
  // get a wider piece-avoidance radius than kelp and the reef: config.collision.rockPieceAvoidRadius
  // keeps even the biggest solid rock's surface collision.pieceClearance clear of a piece.
  const rockBounds = {
    ...bounds,
    avoid: [
      spawnAvoid,
      ...pieces.map((piece) => ({ x: piece.position.x, z: piece.position.z, radius: config.collision.rockPieceAvoidRadius })),
      ...zoneAvoid,
      ...zoneModelAvoid,
    ],
  };

  const onBoard = (spot) => Math.hypot(spot.x - boardAvoid.x, spot.z - boardAvoid.z) <= boardAvoid.radius;
  const rocks = createRocks(scatter(environment.rocks, rng, rockBounds), rng, floor, config.collision, materials, environment.rockShade, config.seasonal?.rockCap, onBoard);
  scene.add(rocks.mesh);
  colliders.push(...rocks.colliders);

  const kelpSpots = zones.flatMap((zone) =>
    cluster(environment.kelpPerZone, rng, { x: zone.x, z: zone.z, radius: environment.kelpZoneRadius }, avoid),
  );
  kelpSpots.push(...scatter(Math.max(environment.kelp - kelpSpots.length, 0), rng, bounds));
  // Kelp leaves the board's footprint after the scatter, not through its avoid list, and every
  // clump still draws its random numbers (a clump on the board is only hidden), so the layout
  // never depends on the board (the barn mark's kelp-clear test pins that layout).
  const kelp = createKelp(kelpSpots, rng, floor, kelpConfig, onBoard);
  scene.add(kelp.mesh);
  const kelpCount = kelp.mesh.count;

  // Coral, kelp, crops and fish are soft (spec 4.3): the reef adds no colliders.
  const reef = createReef(rng, config, [...zoneModelAvoid, boardAvoid]);
  scene.add(reef);

  // The corkboard stands on the sand, turned toward the start; the game relabels its plank when the
  // language changes.
  const thankBoard = createThankYouBoard(boardCfg, THANKS_COPY.board, {
    doc,
    floorY: floorHeight(boardCfg.position.x, boardCfg.position.z, floor) - 0.3,
  });
  scene.add(thankBoard.group);
  colliders.push(thankBoard.collider);

  const bubbles = createBubbles(environment.bubbles, rng, tank, materials);
  scene.add(bubbles.mesh);

  // The seasonal tree grove (Christmas plan, Tasks 5 and 7b): soft, like the reef, so it adds no collider.
  if (config.seasonal?.tree) {
    (config.seasonal.trees ?? []).forEach((spot, i) => scene.add(createChristmasTree(config.seasonal.tree, spot, floor, environment.seed + 23 + i)));
  }

  const marineSnow = createMarineSnow(tank, waterConfig.snow, mulberry32(environment.seed + 11));
  scene.add(marineSnow.points);

  // The crop sway shares this uniform so it freezes with the tank, driven
  // below from the same pausable `time` as the floor, kelp and water.
  const cropUniforms = { uTime: { value: 0 } };

  // Stand-in colliders per zone, kept by zone id so dressZone() can find and remove exactly its
  // own grey stand-in colliders (by reference) once the real barn swaps in.
  const zoneColliders = new Map();
  // One bloom target per zone (src/game/bloom.js drives its amount): the crop fields' growth
  // uniforms and the landmark's light materials; dressZone() swaps the stand-in's lights for the
  // real barn's once it loads.
  const bloomTargets = new Map(zones.map((zone) => [zone.id, createBloomTarget(config.bloom)]));
  // Each landmark's update(time) (moving parts), driven below from the same pausable time as the
  // floor, kelp and water, so they freeze with the tank.
  const landmarkUpdates = [];
  // The Christmas light strings (Task 3) exist once dressZone() has loaded the barn; their updates
  // join this list then, and take the reduced-motion flag the game sets.
  const lightUpdates = [];
  // The strings' additive halo layers: low detail hides them (setDetail), also those that arrive later.
  const lightHalos = [];
  let lowDetail = false;
  let still = false;
  // Zone 5's projector screen (Plan 4): the game loads its images once the sub comes near it.
  let projector = null;
  for (const zone of zones) {
    const target = bloomTargets.get(zone.id);
    const landmark = createLandmark(zone.landmark, config.seasonal);
    const groundY = floorHeight(zone.x, zone.z, floor) - 0.3;
    landmark.position.set(zone.x, groundY, zone.z);
    scene.add(landmark);
    registerLights(target, landmark.userData.lightMaterials ?? [], config.bloom);
    for (const { uniform, base } of landmark.userData.growth ?? []) registerGrowth(target, uniform, base ?? config.bloom.seedlingGrowth);
    if (landmark.userData.update) landmarkUpdates.push(landmark.userData.update);
    if (landmark.userData.projector) {
      const { screen, load, setReducedMotion } = landmark.userData.projector;
      projector = { load, setReducedMotion, position: { x: zone.x + screen.x, y: groundY + screen.y, z: zone.z + screen.z } };
    }

    const standIn = createStandIn(zone.landmark);
    if (standIn) {
      standIn.position.copy(landmark.position);
      scene.add(standIn);
      registerLights(target, standIn.userData.lightMaterials, config.bloom);
    }

    const place = (local) => placeCollider(local, zone, groundY);
    const placed = landmarkColliders(zone.landmark).map(place);
    const placedStandIn = standInColliders(zone.landmark).map(place);
    colliders.push(...placed, ...placedStandIn);
    // dressZone() removes exactly these (by reference) once the real model is in.
    zoneColliders.set(zone.id, placedStandIn);

    for (const field of plantZoneFields(zone, config.zoneModels[zone.landmark], config, { uTime: cropUniforms.uTime, target })) {
      scene.add(field);
    }

    const model = config.zoneModels[zone.landmark]?.model;
    if (model) placeZoneModel(scene, zone, model, config, { colliders: placed });

    const look = config.zoneModels[zone.landmark];
    if (look?.logoPlants) {
      const plants = createLogoPlants(zone, look, config.martechLogos, config, { uGrowth: target.growth });
      scene.add(plants.group);
      landmarkUpdates.push(plants.update);
    }
  }

  // The tank renders at once with the code-built landmarks and the grey stand-ins; any zone
  // with dressing data gets its real models swapped in once they finish loading.
  for (const zone of zones) {
    if (config.zoneDressing[zone.landmark]) {
      dressZone(scene, zone, config, {
        uniforms: cropUniforms,
        colliders,
        greyColliders: zoneColliders.get(zone.id),
        bloomTarget: bloomTargets.get(zone.id),
      }).then((dressed) => {
        lightUpdates.push(...(dressed?.lightUpdates ?? []));
        for (const halo of dressed?.lightHalos ?? []) {
          halo.visible = !lowDetail;
          lightHalos.push(halo);
        }
      });
    }
  }

  return {
    update(time, dt) {
      floorMaterial.uniforms.uTime.value = time;
      kelp.uniforms.uTime.value = time;
      cropUniforms.uTime.value = time;
      bubbles.update(dt);
      water.update(time);
      aquarium.update(time);
      marineSnow.update(time);
      for (const update of landmarkUpdates) update(time);
      for (const update of lightUpdates) update(time, still);
    },
    // Reduced motion (the game passes the flag once): the light strings hold steady.
    setReducedMotion(value) {
      still = value;
    },
    colliders,
    // { group, collider, relabel(word) } for the thank-you board.
    thankBoard,
    // { load(), setReducedMotion(still), position } for zone 5's screen, or null.
    projector,
    // Low detail (Plan 4b spec 7): config.detail.instanceFactor of the kelp and the marine snow and
    // no light shafts; 'high' brings them back. The geometry stays, so switching is instant.
    setDetail(level) {
      const low = level === 'low';
      lowDetail = low;
      const share = (count) => (low ? Math.ceil(count * config.detail.instanceFactor) : count);
      kelp.mesh.count = share(kelpCount);
      marineSnow.points.geometry.setDrawRange(0, share(waterConfig.snow.count));
      for (const shaft of water.shafts) shaft.visible = !low;
      for (const halo of lightHalos) halo.visible = !low;
    },
    // amount 0 to 1 from the game's bloom state (src/game/bloom.js).
    setBloom(zoneId, amount) {
      const target = bloomTargets.get(zoneId);
      if (target) applyBloom(target, amount, config.bloom);
    },
  };
}

// A displaced plane that matches floorHeight(), cut exactly to the tank footprint so the sand
// meets the glass walls in straight edges.
export function createFloorMesh(tank, floor, material) {
  const geometry = new THREE.PlaneGeometry(tank.halfWidth * 2, tank.halfDepth * 2, 128, 128);
  geometry.rotateX(-Math.PI / 2);
  const position = geometry.attributes.position;
  for (let i = 0; i < position.count; i += 1) {
    position.setY(i, floorHeight(position.getX(i), position.getZ(i), floor));
  }
  geometry.computeVertexNormals();
  return new THREE.Mesh(geometry, material);
}

// Builds the rock field and, alongside it, one sphere collider per rock large enough to be solid
// (config.collision.minRockSize and up). The rng calls below run in the exact order they always
// have, so the rocks themselves land exactly where they did before collision existed: three calls
// for the rotation, though only the second (the yaw) is used now, so the placement stays repeatable
// and the same rng continues on to the kelp and the reef in the same order.
function createRocks(spots, rng, floor, collision, materials, rockShade, rockCap = null, skip = () => false) {
  const geometry = new THREE.IcosahedronGeometry(1, 1);
  shadeFromHeight(geometry, rockShade);
  if (rockCap) addSnowBand(geometry, rockCap);
  const material = new THREE.MeshStandardMaterial({
    color: materials.rock,
    roughness: 0.9,
    flatShading: true,
    vertexColors: true,
  });
  if (rockCap) addSnowShader(material, rockCap);
  const mesh = new THREE.InstancedMesh(geometry, material, spots.length);
  mesh.name = 'rocks';
  const caps = rockCap ? new Float32Array(spots.length) : null;
  const matrix = new THREE.Matrix4();
  const rotation = new THREE.Quaternion();
  const up = new THREE.Vector3(0, 1, 0);
  const scale = new THREE.Vector3();
  const position = new THREE.Vector3();
  const colliders = [];
  spots.forEach((spot, i) => {
    const size = 0.5 + rng() ** 2 * 2.8;
    const scaleX = size * (0.8 + rng() * 0.5);
    const scaleY = size * (0.5 + rng() * 0.4);
    const scaleZ = size * (0.8 + rng() * 0.5);
    if (skip(spot)) scale.set(0, 0, 0);
    else scale.set(scaleX, scaleY, scaleZ);
    rng(); // was the x Euler angle; the rock no longer tilts off its base
    const yaw = rng();
    rng(); // was the z Euler angle; the rock no longer tilts off its base
    rotation.setFromAxisAngle(up, yaw * Math.PI);
    const y = floorHeight(spot.x, spot.z, floor) - 0.3 * size;
    position.set(spot.x, y, spot.z);
    mesh.setMatrixAt(i, matrix.compose(position, rotation, scale));

    const horizontal = Math.max(scaleX, scaleZ);
    if (caps && horizontal >= rockCap.minSize) caps[i] = 1;
    if (horizontal >= collision.minRockSize && !skip(spot)) {
      colliders.push({ type: 'sphere', x: spot.x, y, z: spot.z, radius: horizontal * collision.rockRadiusFactor });
    }
  });
  mesh.instanceMatrix.needsUpdate = true;
  if (caps) mesh.geometry.setAttribute('aCap', new THREE.InstancedBufferAttribute(caps, 1));
  return { mesh, colliders };
}

// Writes a color attribute, grey `shade` at the geometry's lowest point (y -1) rising to full
// color (1) at its highest (y 1), so an instance always shows a dark underside once rotated
// about Y only (createRocks keeps every rock upright, its own -1..1 y axis pointing world-up).
function shadeFromHeight(geometry, shade) {
  const position = geometry.attributes.position;
  const colors = new Float32Array(position.count * 3);
  for (let i = 0; i < position.count; i += 1) {
    const value = shade + (1 - shade) * (position.getY(i) + 1) / 2;
    colors[i * 3] = value;
    colors[i * 3 + 1] = value;
    colors[i * 3 + 2] = value;
  }
  geometry.setAttribute('color', new THREE.BufferAttribute(colors, 3));
}

// Christmas: aSnow is 1 on the vertices above `from` of the rock's height (-1..1), else 0.
function addSnowBand(geometry, { from }) {
  const position = geometry.attributes.position;
  const snow = new Float32Array(position.count);
  for (let i = 0; i < position.count; i += 1) snow[i] = position.getY(i) > from ? 1 : 0;
  geometry.setAttribute('aSnow', new THREE.BufferAttribute(snow, 1));
}

// Mixes the band toward the cap color, only on the instances whose aCap is 1 (the big rocks).
function addSnowShader(material, { color }) {
  const cap = new THREE.Color(color);
  material.onBeforeCompile = (shader) => {
    shader.uniforms.uCapColor = { value: cap };
    shader.vertexShader = shader.vertexShader
      .replace('#include <common>', '#include <common>\nattribute float aSnow;\nattribute float aCap;\nvarying float vSnow;')
      .replace('#include <begin_vertex>', '#include <begin_vertex>\nvSnow = aSnow * aCap;');
    shader.fragmentShader = shader.fragmentShader
      .replace('#include <common>', '#include <common>\nuniform vec3 uCapColor;\nvarying float vSnow;')
      .replace('#include <color_fragment>', '#include <color_fragment>\ndiffuseColor.rgb = mix(diffuseColor.rgb, uCapColor, vSnow);');
  };
}

function createBubbles(count, rng, tank, materials) {
  const geometry = new THREE.SphereGeometry(0.12, 8, 6);
  const material = new THREE.MeshStandardMaterial({ color: materials.bubble, transparent: true, opacity: 0.45, roughness: 0.1 });
  const mesh = new THREE.InstancedMesh(geometry, material, count);
  const items = Array.from({ length: count }, () => ({
    x: (rng() * 2 - 1) * tank.halfWidth,
    z: (rng() * 2 - 1) * tank.halfDepth,
    y: rng() * tank.ceilingY,
    speed: 1 + rng() * 1.5,
    size: 0.6 + rng() * 1.2,
    phase: rng() * Math.PI * 2,
  }));
  const matrix = new THREE.Matrix4();
  let clock = 0;

  function update(dt) {
    clock += dt;
    items.forEach((bubble, i) => {
      bubble.y += bubble.speed * dt;
      if (bubble.y > tank.ceilingY) bubble.y = 0;
      matrix.makeScale(bubble.size, bubble.size, bubble.size);
      matrix.setPosition(bubble.x + Math.sin(clock * 2 + bubble.phase) * 0.15, bubble.y, bubble.z);
      mesh.setMatrixAt(i, matrix);
    });
    mesh.instanceMatrix.needsUpdate = true;
  }

  update(0);
  return { mesh, update };
}
