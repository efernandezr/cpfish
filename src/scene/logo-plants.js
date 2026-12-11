import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { SVGLoader } from 'three/addons/loaders/SVGLoader.js';
import { floorHeight } from '../game/tank.js';
import { cropPositions } from '../game/zone-layout.js';
import { paint, applyGrowth } from './part-helpers.js';

// Zone 5's (Enablement Team) logo plants (demo design 7.2): rows of stalks whose fruit are 3D logos
// extruded from SVG files, one InstancedMesh for all the stalks and one per logo. A logo whose
// file is missing or cannot be parsed becomes a generic icon, so the zone always shows. Stalks
// and logos grow with the zone's bloom (uGrowth), and the logos swing gently with the tank time.

const STALK_SINK = 0.1;

const defaultFetchText = (url) =>
  fetch(url).then((response) => {
    if (!response.ok) throw new Error(`${url}: HTTP ${response.status}`);
    return response.text();
  });

// One logo geometry from SVG text: every drawn path extruded, painted `color` (or its own SVG
// fill when color is null), later paths `layer` further forward so lettering stands proud of the
// shape under it, then centered and scaled so its larger side is `size`, facing +Z. Paths inside
// defs, masks and clip paths are not drawn (the Salesforce file masks with a full-size rectangle).
export function logoGeometryFromSvg(text, { size, depth, layer, curveSegments, color }) {
  const { paths } = new SVGLoader().parse(text);
  const drawn = paths.filter((path) => !path.userData?.node?.closest?.('defs, mask, clipPath'));
  const geometries = [];
  drawn.forEach((path, index) => {
    const shapes = path.toShapes();
    if (shapes.length === 0) return;
    // One unit deep in SVG units for now; the scale below sets the real depth.
    const geometry = new THREE.ExtrudeGeometry(shapes, { depth: 1, bevelEnabled: false, curveSegments });
    geometry.translate(0, 0, -index * (layer / depth));
    geometries.push(paint(geometry, color ?? path.color.getHex()));
  });
  if (geometries.length === 0) throw new Error('The SVG has no path to draw');
  const merged = mergeGeometries(geometries, false);
  merged.computeBoundingBox();
  const box = merged.boundingBox;
  const scale = size / Math.max(box.max.x - box.min.x, box.max.y - box.min.y);
  merged.translate(-(box.min.x + box.max.x) / 2, -(box.min.y + box.max.y) / 2, 0);
  // SVG y runs down: flip y to stand the logo upright, and flip z with it so the triangle
  // winding (which faces are lit) stays outward. The front then faces +Z.
  merged.scale(scale, -scale, -depth);
  merged.computeBoundingBox();
  merged.translate(0, 0, -(merged.boundingBox.min.z + merged.boundingBox.max.z) / 2);
  return merged;
}

// The generic icon: a rounded tile with a round hole, `size` across, centered, facing +Z.
export function fallbackLogoGeometry({ size, depth, curveSegments, color }) {
  const half = size / 2;
  const corner = size * 0.22;
  const shape = new THREE.Shape();
  shape.moveTo(-half + corner, -half);
  shape.lineTo(half - corner, -half);
  shape.quadraticCurveTo(half, -half, half, -half + corner);
  shape.lineTo(half, half - corner);
  shape.quadraticCurveTo(half, half, half - corner, half);
  shape.lineTo(-half + corner, half);
  shape.quadraticCurveTo(-half, half, -half, half - corner);
  shape.lineTo(-half, -half + corner);
  shape.quadraticCurveTo(-half, -half, -half + corner, -half);
  const hole = new THREE.Path();
  hole.absarc(0, 0, size * 0.22, 0, Math.PI * 2, true);
  shape.holes.push(hole);
  const geometry = new THREE.ExtrudeGeometry(shape, { depth, bevelEnabled: false, curveSegments });
  geometry.translate(0, 0, -depth / 2);
  return paint(geometry, color);
}

// Fetches and builds one logo; never rejects. On any failure it warns once and returns the
// generic icon in the entry's color (or fallbackColor when the entry keeps its SVG colors).
export async function loadLogoGeometry(entry, options, { fetchText = defaultFetchText, fallbackColor }) {
  try {
    return logoGeometryFromSvg(await fetchText(entry.file), { ...options, color: entry.color });
  } catch (error) {
    console.warn(`Logo "${entry.id}" could not be built from ${entry.file}; showing the generic icon.`, error);
    return fallbackLogoGeometry({ ...options, color: entry.color ?? fallbackColor });
  }
}

function stalkGeometry(plants, colors) {
  const stalk = new THREE.CylinderGeometry(plants.stalkRadius * 0.6, plants.stalkRadius, plants.stalkHeight, 6);
  stalk.translate(0, plants.stalkHeight / 2, 0);
  const leaves = [-1, 1].map((side) => {
    const leaf = new THREE.SphereGeometry(1, 8, 4);
    leaf.scale(plants.leafLength / 2, 0.03, 0.14);
    leaf.translate((side * plants.leafLength) / 2, plants.stalkHeight * (side < 0 ? 0.4 : 0.55), 0);
    return paint(leaf, colors.leaf);
  });
  return mergeGeometries([paint(stalk, colors.stalk), ...leaves], false);
}

// One Santa hat for a plant, its base at the plant's origin like the logo: a red cone and a white
// brim ring on the logo's top edge, `size` across, tilted a little. Painted by vertex color.
function plantHatGeometry(plants, hat, scale) {
  const radius = (plants.logoSize * scale) / 2;
  const height = radius * 2.2;
  const cone = new THREE.ConeGeometry(radius, height, 12);
  cone.translate(0, height / 2, 0);
  const brim = new THREE.TorusGeometry(radius, radius * 0.28, 6, 12);
  brim.rotateX(Math.PI / 2);
  const geometry = mergeGeometries([paint(cone, hat.color), paint(brim, hat.trim)], false);
  geometry.rotateZ(-hat.tilt * 0.5);
  geometry.translate(0, plants.stalkHeight + plants.logoSize - radius * 0.3, 0);
  return geometry;
}

// Plants look.logoPlants in world coordinates on the sand (row r grows logos[r % logos.length]),
// skipping the zone's piece. Returns the group at once with the stalks; the logos join it when
// `ready` resolves. update(time) swings the logos, reading the tank time only.
export function createLogoPlants(zone, look, logos, config, { uGrowth, fetchText } = {}) {
  const { logoPlants: plants, colors } = look;
  const group = new THREE.Group();
  group.name = `logo-plants:${zone.landmark}`;
  const avoid = config.pieces
    .filter((piece) => piece.zone === zone.id)
    .map((piece) => ({ x: piece.position.x, z: piece.position.z, radius: config.environment.pieceAvoidRadius }));
  const rows = Array.from({ length: plants.rows }, (_, row) => ({
    logo: logos[row % logos.length],
    spots: cropPositions({ ...plants, rows: 1, origin: { x: plants.origin.x, z: plants.origin.z + row * plants.rowGap } }, zone, avoid),
  }));
  const ground = (spot) => floorHeight(spot.x, spot.z, config.floor) - STALK_SINK;

  const allSpots = rows.flatMap((row) => row.spots);
  const stalkMaterial = applyGrowth(new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.8 }), uGrowth);
  const stalks = new THREE.InstancedMesh(stalkGeometry(plants, colors), stalkMaterial, allSpots.length);
  stalks.name = 'logo-stalks';
  const matrix = new THREE.Matrix4();
  allSpots.forEach((spot, i) => stalks.setMatrixAt(i, matrix.makeTranslation(spot.x, ground(spot), spot.z)));
  stalks.instanceMatrix.needsUpdate = true;
  group.add(stalks);

  // The season's hats: one instance per plant, posed with the logos and grown with the bloom.
  const hatLook = config.seasonal?.plantHats && (config.subModel.hat ?? null);
  let hats = null;
  if (hatLook) {
    const hatMaterial = applyGrowth(new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.85 }), uGrowth);
    hats = new THREE.InstancedMesh(plantHatGeometry(plants, hatLook, config.seasonal.plantHats.scale), hatMaterial, allSpots.length);
    hats.name = 'christmas-plant-hats';
    group.add(hats);
  }

  const fruits = [];
  const pose = (mesh, spots, time) => {
    spots.forEach((spot, i) => {
      const yaw = plants.swing * Math.sin(time * plants.swingSpeed + spot.x * 0.7 + spot.z * 0.3);
      mesh.setMatrixAt(i, matrix.makeRotationY(yaw).setPosition(spot.x, ground(spot), spot.z));
    });
    mesh.instanceMatrix.needsUpdate = true;
  };

  if (hats) pose(hats, allSpots, 0);
  const fruitMaterial = applyGrowth(new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.45, metalness: 0.1 }), uGrowth);
  const options = { size: plants.logoSize, depth: plants.logoDepth, layer: plants.layer, curveSegments: plants.curveSegments };
  const uniqueLogos = [...new Set(rows.map((row) => row.logo))];
  const ready = Promise.all(
    uniqueLogos.map(async (logo) => {
      const spots = rows.filter((row) => row.logo === logo).flatMap((row) => row.spots);
      const geometry = await loadLogoGeometry(logo, options, { fetchText, fallbackColor: colors.fallback });
      // The logo hangs at the top of its stalk with the plant's base at the instance origin, so
      // the growth uniform shrinks the whole plant toward the sand.
      geometry.translate(0, plants.stalkHeight + plants.logoSize / 2, 0);
      const mesh = new THREE.InstancedMesh(geometry, fruitMaterial, spots.length);
      mesh.name = `logo-fruit:${logo.id}`;
      pose(mesh, spots, 0);
      group.add(mesh);
      fruits.push({ mesh, spots });
    }),
  ).then(() => undefined);

  return {
    group,
    ready,
    update(time) {
      for (const { mesh, spots } of fruits) pose(mesh, spots, time);
      if (hats) pose(hats, allSpots, time);
    },
  };
}
