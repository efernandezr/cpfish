import * as THREE from 'three';
import { floorHeight } from '../game/tank.js';
import { fencePosts, cropPositions } from '../game/zone-layout.js';
import { loadModel } from './models.js';
import { createCropField } from './crop-field.js';
import { registerLights } from './bloom-targets.js';
import { createBarnDecal } from './zone-lighthouse.js';
import { createLightString } from './light-string.js';

// fence.glb's long side runs along its local +X, not -Z, so a post needs a
// quarter turn on top of the yaw fencePosts() gives (which follows the -Z
// forward convention used everywhere else, see zone-layout.js).
const FENCE_YAW_OFFSET = Math.PI / 2;

const GROUND_SINK = 0.2;

// The barn's front gable doors in the barn's own frame (measured from barn.glb after loadModel's
// scaling): the doors' front face and the seam between them, with their middle height.
const DOOR_FRONT_Z = 4.88;
const DOOR_SEAM_X = -0.05;
const DOOR_MID_Y = 1.55;

// The Christmas wreath (Task 7c): a torus, a red bow and a few berries, standing on the doors'
// front face and facing out (+z in the barn's frame).
function buildWreath(look) {
  const wreath = new THREE.Group();
  wreath.name = 'christmas-wreath';
  wreath.position.set(DOOR_SEAM_X, DOOR_MID_Y, DOOR_FRONT_Z + look.tube * 0.6);
  const material = (color) => new THREE.MeshStandardMaterial({ color, roughness: 0.8, metalness: 0 });
  wreath.add(new THREE.Mesh(new THREE.TorusGeometry(look.radius, look.tube, 10, 28), material(look.color)));

  const bow = new THREE.Group();
  bow.name = 'wreath-bow';
  bow.position.set(0, -look.radius, look.tube);
  const bowMaterial = material(look.bow);
  for (const side of [-1, 1]) {
    const loop = new THREE.Mesh(new THREE.SphereGeometry(look.tube * 1.1, 8, 6), bowMaterial);
    loop.scale.set(1.6, 1, 0.6);
    loop.position.x = side * look.tube * 1.5;
    loop.rotation.z = side * -0.4;
    bow.add(loop);
  }
  bow.add(new THREE.Mesh(new THREE.SphereGeometry(look.tube * 0.7, 8, 6), bowMaterial));
  wreath.add(bow);

  const berryMaterial = material(look.berries);
  for (const angle of [0.5, 1.4, 2.5, 3.6, 5.2]) {
    const berry = new THREE.Mesh(new THREE.SphereGeometry(look.tube * 0.4, 6, 5), berryMaterial);
    berry.position.set(Math.cos(angle) * look.radius, Math.sin(angle) * look.radius, look.tube * 0.8);
    wreath.add(berry);
  }
  return wreath;
}

// Loads the barn and fence for one dressed zone, places them from
// config.zoneDressing, plants a crop field, and swaps out the grey barn
// stand-in once everything is in (the code-built landmark, zone 1's
// lighthouse, stays). On any load failure it warns and leaves the stand-in
// in place, so the game never breaks over a missing model. `uniforms`
// (optional) is the { uTime } object environment.js drives from its
// pausable `time`, so the crop sway freezes with the tank.
// `colliders` (optional) is environment.js's shared world-collider array: once the real models
// are in, this removes `greyColliders` (that zone's stand-in colliders, by reference) from it and
// adds solid shapes for the barn and every fence post. `bloomTarget` (optional, from
// bloom-targets.js) gets its crop field's growth uniform and, once the barn loads, its own
// materials as zone lights in place of the stand-in's. `loadTexture` (optional) loads the barn
// decal's wordmark (Plan 4b; a stub in node tests, three's TextureLoader by default).
export async function dressZone(scene, zone, config, { uniforms, colliders, greyColliders = [], bloomTarget, loadTexture } = {}) {
  const dressing = config.zoneDressing[zone.landmark];
  if (!dressing) return { lightUpdates: [], lightHalos: [] };

  let barn;
  let fence;
  try {
    [barn, fence] = await Promise.all([loadModel('barn', config.models), loadModel('fence', config.models)]);
  } catch (error) {
    console.warn(`dressZone: could not load models for zone "${zone.landmark}"`, error);
    return { lightUpdates: [], lightHalos: [] };
  }

  // Measured while the barn still sits at the origin with no rotation, before place() below turns
  // it: the barn is yawed (spec: the model itself is not square), so a box measured AFTER turning
  // it would be the larger axis-aligned box of the turned model, not the barn's own footprint (see
  // swapColliders()).
  const barnLocalBox = new THREE.Box3().setFromObject(barn);

  const group = new THREE.Group();
  group.name = `dressed:${zone.landmark}`;

  const place = (object, x, z, yaw) => {
    object.position.set(x, floorHeight(x, z, config.floor) - GROUND_SINK, z);
    object.rotation.y = yaw;
    group.add(object);
  };

  const barnX = zone.x + dressing.barn.x;
  const barnZ = zone.z + dressing.barn.z;
  place(barn, barnX, barnZ, dressing.barn.yaw);

  // The Syngenta wordmark on the barn's long wall (Plan 4b): in a frame placed and turned like the
  // barn but not scaled, since loadModel scales the barn itself.
  const decalLook = config.zoneModels[zone.landmark]?.decal;
  if (decalLook) {
    const frame = new THREE.Group();
    frame.name = 'barn-decal-frame';
    frame.position.copy(barn.position);
    frame.rotation.y = dressing.barn.yaw;
    frame.add(createBarnDecal(decalLook, { loadTexture }));
    group.add(frame);
  }

  // Christmas season (Task 3): the barn's snow cap and two light strings, from config.seasonal.
  const lightUpdates = [];
  const lightHalos = [];
  const { barnCap, lights, wreath } = config.seasonal ?? {};
  const barnBase = barn.position.clone();
  if (barnCap) {
    const capFrame = new THREE.Group();
    capFrame.name = 'barn-cap-frame';
    capFrame.position.copy(barnBase);
    capFrame.rotation.y = dressing.barn.yaw;
    capFrame.add(buildBarnCap(barnLocalBox, barnCap));
    group.add(capFrame);
  }

  if (wreath) {
    const wreathFrame = new THREE.Group();
    wreathFrame.name = 'barn-wreath-frame';
    wreathFrame.position.copy(barnBase);
    wreathFrame.rotation.y = dressing.barn.yaw;
    wreathFrame.add(buildWreath(wreath));
    group.add(wreathFrame);
  }

  const posts = fencePosts(dressing.fence.from, dressing.fence.to, config.models.fence.length);
  for (const mesh of instanceFence(fence, posts, zone, config.floor)) group.add(mesh);

  const avoid = config.pieces
    .filter((piece) => piece.zone === zone.id)
    .map((piece) => ({ x: piece.position.x, z: piece.position.z, radius: config.environment.pieceAvoidRadius }));
  const cropSpots = cropPositions(dressing.crops, zone, avoid);
  const cropUniforms = { uTime: (uniforms ?? { uTime: { value: 0 } }).uTime, uGrowth: bloomTarget?.growth ?? { value: 1 } };
  group.add(
    createCropField(cropSpots, config.environment.crop, config.floor, config.environment.seed, cropUniforms, `crop-field:${zone.landmark}`),
  );

  if (lights) {
    const strings = [
      createLightString(barnTrimPoints(barnLocalBox, barnBase, dressing.barn.yaw, lights, barnCap), lights),
      createLightString(fenceLightPoints(posts, zone, config.floor, fence), lights),
    ];
    for (const { group: stringGroup, update, halo } of strings) {
      group.add(stringGroup);
      lightUpdates.push(update);
      lightHalos.push(halo);
    }
  }

  scene.add(group);

  // The grey barn stand-in goes; the code-built lighthouse (the landmark) stays.
  const standIn = scene.getObjectByName(`stand-in:${zone.landmark}`);
  if (standIn) scene.remove(standIn);

  // The real barn's white trim lights up on bloom instead of the stand-in (Plan 4c Task 4b: every
  // material glowing turned the whole barn cream); the lighthouse keeps its own lights.
  if (bloomTarget) {
    for (const material of standIn?.userData.lightMaterials ?? []) {
      const index = bloomTarget.lights.indexOf(material);
      if (index !== -1) bloomTarget.lights.splice(index, 1);
    }
    registerLights(bloomTarget, barnLightMaterials(barn, config.bloom.barnLightMaterials), config.bloom);
  }

  if (colliders) {
    swapColliders(colliders, greyColliders, {
      barnLocalBox,
      barnX,
      barnZ,
      barnYaw: dressing.barn.yaw,
      posts,
      fence,
      zone,
      floor: config.floor,
    });
  }
  return { lightUpdates, lightHalos };
}

// The roof as the bulbs and the cap read it: the ridge runs along the box's longer side at its top,
// the eaves sit at barnCap.eaveShare of its height on both long edges. `a` is the ridge axis, `b`
// the axis across it; `half` the run from ridge to eave, `rise` the climb.
function roofShape(box, barnCap) {
  const longX = box.max.x - box.min.x >= box.max.z - box.min.z;
  const [a0, a1] = longX ? [box.min.x, box.max.x] : [box.min.z, box.max.z];
  const [b0, b1] = longX ? [box.min.z, box.max.z] : [box.min.x, box.max.x];
  const eaveY = box.min.y + (box.max.y - box.min.y) * barnCap.eaveShare;
  return { longX, a0, a1, b0, b1, mid: (b0 + b1) / 2, half: (b1 - b0) / 2, eaveY, ridgeY: box.max.y, rise: box.max.y - eaveY };
}

// Two thin sloped slabs (a gable) from each eave up to the ridge, in the barn's local frame, with
// the overhang past the eave (along the slope) and the gable ends. Each slab's bottom lies on the
// roof line; the top edges meet at ridge + thickness * cos(slope).
export function buildBarnCap(box, barnCap) {
  const roof = roofShape(box, barnCap);
  const cap = new THREE.Group();
  cap.name = 'barn-snow-cap';
  const material = new THREE.MeshStandardMaterial({ color: barnCap.color, roughness: 0.9 });
  const length = roof.a1 - roof.a0 + 2 * barnCap.overhang;
  const slope = Math.hypot(roof.half, roof.rise);
  const width = slope + barnCap.overhang;
  const angle = Math.atan2(roof.rise, roof.half);
  for (const side of [-1, 1]) {
    // The top surface runs from the eave (side * half from the middle) to the ridge; the slab
    // extends `overhang` past the eave along the same line; its bottom lies on the roof line.
    const slab = new THREE.Mesh(
      new THREE.BoxGeometry(roof.longX ? length : width, barnCap.thickness, roof.longX ? width : length),
      material,
    );
    slab.name = 'barn-snow-cap-slab';
    // In the across-and-up plane: the slab's BOTTOM surface lies on the roof line from the ridge R
    // down the slope direction d for `width`; its centre is the middle of that line lifted by half
    // the thickness along the upward normal n, so the top sits `thickness` above the roof.
    const cos = Math.cos(angle);
    const sin = Math.sin(angle);
    const across = roof.mid + side * cos * (width / 2) + side * sin * (barnCap.thickness / 2);
    const y = roof.ridgeY - sin * (width / 2) + cos * (barnCap.thickness / 2);
    const aMid = (roof.a0 + roof.a1) / 2;
    if (roof.longX) {
      slab.position.set(aMid, y, across);
      slab.rotation.x = side * angle;
    } else {
      slab.position.set(across, y, aMid);
      slab.rotation.z = -side * angle;
    }
    cap.add(slab);
  }
  return cap;
}

// World points for the barn's roof trim: the ridge bulbs sit on top of the cap, the eave bulbs hang
// just below its overhanging edge; spaced `lights.spacing` along the ridge axis, turned by `yaw`
// about the barn's own position.
export function barnTrimPoints(box, base, yaw, lights, barnCap) {
  const roof = roofShape(box, barnCap);
  const angle = Math.atan2(roof.rise, roof.half);
  // The slab's overhang runs along the slope: its edge reaches half + overhang * cos across and
  // drops overhang * sin below the eave line. The eave bulbs hang just under that edge; the ridge
  // bulbs sit on the cap's top, thickness * cos above the ridge.
  const edgeY = roof.eaveY - barnCap.overhang * Math.sin(angle) - lights.radius;
  const reach = roof.half + barnCap.overhang * Math.cos(angle);
  const lines = [
    { across: roof.mid, y: roof.ridgeY + barnCap.thickness * Math.cos(angle) + lights.radius },
    { across: roof.mid - reach, y: edgeY },
    { across: roof.mid + reach, y: edgeY },
  ];
  const count = Math.floor((roof.a1 - roof.a0) / lights.spacing) + 1;
  const points = [];
  for (const line of lines) {
    for (let i = 0; i < count; i += 1) {
      const along = roof.a0 + i * lights.spacing;
      const local = roof.longX ? new THREE.Vector3(along, line.y, line.across) : new THREE.Vector3(line.across, line.y, along);
      local.applyAxisAngle(new THREE.Vector3(0, 1, 0), yaw).add(base);
      points.push({ x: local.x, y: local.y, z: local.z });
    }
  }
  return points;
}

// World points for the fence: a bulb on each post top and one between neighbouring posts.
export function fenceLightPoints(posts, zone, floor, fence) {
  const top = new THREE.Box3().setFromObject(fence).max.y;
  const tops = posts.map((post) => {
    const x = zone.x + post.x;
    const z = zone.z + post.z;
    return { x, y: floorHeight(x, z, floor) - GROUND_SINK + top, z };
  });
  const points = [];
  tops.forEach((point, i) => {
    points.push(point);
    const next = tops[i + 1];
    if (next) points.push({ x: (point.x + next.x) / 2, y: (point.y + next.y) / 2, z: (point.z + next.z) / 2 });
  });
  return points;
}

// Replaces a zone's stand-in colliders (by reference) with shapes measured from the real models: a
// yawed box around the barn (measured before place() turned it, so it is the barn's own footprint,
// not the larger axis-aligned box of the turned model), and one box per fence post, built from
// the fence template's own scaled local bounding box (see instanceFence()) at each post's yaw. The
// barn and the fence posts both place their box at the object's own placement point, the same way
// the fence colliders always have, rather than a separately measured box center.
function swapColliders(colliders, greyColliders, { barnLocalBox, barnX, barnZ, barnYaw, posts, fence, zone, floor }) {
  for (const collider of greyColliders) {
    const index = colliders.indexOf(collider);
    if (index !== -1) colliders.splice(index, 1);
  }

  const barnSize = new THREE.Vector3();
  barnLocalBox.getSize(barnSize);
  colliders.push({
    type: 'box',
    x: barnX,
    z: barnZ,
    halfX: barnSize.x / 2,
    halfZ: barnSize.z / 2,
    yaw: barnYaw,
    yMin: floorHeight(barnX, barnZ, floor) - GROUND_SINK + barnLocalBox.min.y,
    yMax: floorHeight(barnX, barnZ, floor) - GROUND_SINK + barnLocalBox.max.y,
  });

  const fenceBox = new THREE.Box3().setFromObject(fence);
  const fenceSize = new THREE.Vector3();
  fenceBox.getSize(fenceSize);
  const fenceHalfX = fenceSize.x / 2;
  const fenceHalfZ = fenceSize.z / 2;
  for (const post of posts) {
    const x = zone.x + post.x;
    const z = zone.z + post.z;
    colliders.push({
      type: 'box',
      x,
      z,
      halfX: fenceHalfX,
      halfZ: fenceHalfZ,
      yaw: post.yaw + FENCE_YAW_OFFSET,
      yMin: floorHeight(x, z, floor) - GROUND_SINK + fenceBox.min.y,
      yMax: floorHeight(x, z, floor) - GROUND_SINK + fenceBox.max.y,
    });
  }
}

// Builds one InstancedMesh per sub-mesh of the fence template (most fence
// models have just one), with one instance per fencePosts() point. Reads
// each sub-mesh's transform relative to the template root (already scaled
// to config.models.fence.length by loadModel()) and composes it with each
// post's world placement, so the result matches placing a scaled clone at
// every post without paying for N separate objects.
export function instanceFence(template, posts, zone, floor) {
  template.updateMatrixWorld(true);
  const subMeshes = [];
  template.traverse((child) => {
    if (child.isMesh) subMeshes.push({ geometry: child.geometry, material: child.material, localMatrix: child.matrixWorld.clone() });
  });

  const up = new THREE.Vector3(0, 1, 0);
  const rotation = new THREE.Quaternion();
  const identityScale = new THREE.Vector3(1, 1, 1);
  const postMatrix = new THREE.Matrix4();
  const instanceMatrix = new THREE.Matrix4();

  return subMeshes.map(({ geometry, material, localMatrix }) => {
    const mesh = new THREE.InstancedMesh(geometry, material, posts.length);
    posts.forEach((post, i) => {
      const x = zone.x + post.x;
      const z = zone.z + post.z;
      rotation.setFromAxisAngle(up, post.yaw + FENCE_YAW_OFFSET);
      postMatrix.compose(new THREE.Vector3(x, floorHeight(x, z, floor) - GROUND_SINK, z), rotation, identityScale);
      instanceMatrix.multiplyMatrices(postMatrix, localMatrix);
      mesh.setMatrixAt(i, instanceMatrix);
    });
    mesh.instanceMatrix.needsUpdate = true;
    return mesh;
  });
}


// Loads one CC0 model for a code-built zone (config.zoneModels[type].model: { key, x, z, yaw })
// and places it on the sand at the zone center plus its offset, turned by its yaw, named
// `model:<type>`. Its colliders come from config (the zone's landmarkColliders), so nothing is
// swapped once it loads. If it fails to load, grey boxes stand where the box `colliders` (world
// coordinates) are, so the walls the sub bumps into are still visible.
export async function placeZoneModel(scene, zone, placement, config, { colliders = [] } = {}) {
  try {
    const model = await loadModel(placement.key, config.models);
    const x = zone.x + placement.x;
    const z = zone.z + placement.z;
    model.position.set(x, floorHeight(x, z, config.floor) - GROUND_SINK, z);
    model.rotation.y = placement.yaw;
    model.name = `model:${zone.landmark}`;
    scene.add(model);
    return model;
  } catch (error) {
    console.warn(`placeZoneModel: could not load "${placement.key}" for zone "${zone.landmark}"`, error);
    const standIn = new THREE.Group();
    standIn.name = `stand-in:${zone.landmark}`;
    const material = new THREE.MeshStandardMaterial({ color: config.materials.landmark, roughness: 0.85 });
    for (const c of colliders.filter((collider) => collider.type === 'box')) {
      const mesh = new THREE.Mesh(new THREE.BoxGeometry(2 * c.halfX, c.yMax - c.yMin, 2 * c.halfZ), material);
      mesh.position.set(c.x, (c.yMin + c.yMax) / 2, c.z);
      mesh.rotation.y = c.yaw;
      standIn.add(mesh);
    }
    scene.add(standIn);
    return null;
  }
}

// The barn's materials that glow on bloom: those whose name (kept by GLTFLoader from barn.glb) is in
// `names`, each once, in traversal order. A barn without them gives [] and the bloom lights nothing
// on it; the crops and the lighthouse still bloom.
export function barnLightMaterials(barn, names) {
  const materials = [];
  barn.traverse((child) => {
    if (!child.isMesh) return;
    for (const material of [].concat(child.material)) {
      if (names.includes(material.name) && !materials.includes(material)) materials.push(material);
    }
  });
  return materials;
}
