import * as THREE from 'three';
import { floorHeight } from '../game/tank.js';
import { mulberry32 } from '../game/scatter.js';

// The seaweed Christmas tree (Christmas plan, Task 5): stacked cones narrowing upward, baubles
// scattered over the cones' surfaces as one InstancedMesh, and a small emissive star on top. The
// shared look comes from config.christmas.tree (`tree`); each tree's spot, height and base radius
// from one config.christmas.trees entry (`spot`). The group stands on the floor at spot.at and the
// bauble count scales with the height (tree.baubles is for a 6 high tree). Baubles use their own seeded generator so the shared scene rng is never touched.
const STAR_RADIUS = 0.35;
const CONE_SEGMENTS = 14;

// seed: the baubles' generator seed (the environment passes its seed + 23).
export function createChristmasTree(look, spot, floor, seed = 0) {
  const tree = { ...look, ...spot };
  const baubleCount = Math.round(look.baubles * spot.height / 6);
  const group = new THREE.Group();
  group.name = 'christmas-tree';
  group.position.set(tree.at.x, floorHeight(tree.at.x, tree.at.z, floor), tree.at.z);

  // The cones fill the height below the star; each is twice as tall as the step between tiers, so
  // they overlap into one silhouette.
  const usable = tree.height - 2 * STAR_RADIUS;
  const coneHeight = (2 * usable) / (tree.tiers + 1);
  const step = tree.tiers > 1 ? (usable - coneHeight) / (tree.tiers - 1) : 0;
  const material = new THREE.MeshStandardMaterial({ color: tree.color, flatShading: true, roughness: 0.9 });
  const tiers = [];
  for (let i = 0; i < tree.tiers; i += 1) {
    const radius = tree.baseRadius * (1 - i / tree.tiers);
    const cone = new THREE.Mesh(new THREE.ConeGeometry(radius, coneHeight, CONE_SEGMENTS), material);
    cone.name = 'christmas-tree-tier';
    cone.position.y = i * step + coneHeight / 2;
    group.add(cone);
    tiers.push({ radius, base: i * step });
  }

  const rng = mulberry32(seed);
  const baubles = new THREE.InstancedMesh(
    new THREE.SphereGeometry(tree.baubleRadius, 8, 6),
    new THREE.MeshStandardMaterial({ roughness: 0.3, metalness: 0.4 }),
    baubleCount,
  );
  baubles.name = 'christmas-tree-baubles';
  const matrix = new THREE.Matrix4();
  const color = new THREE.Color();
  for (let i = 0; i < baubleCount; i += 1) {
    const tier = tiers[i % tiers.length];
    const along = 0.15 + rng() * 0.6;
    const angle = rng() * Math.PI * 2;
    const reach = tier.radius * (1 - along) + tree.baubleRadius * 0.5;
    matrix.setPosition(Math.cos(angle) * reach, tier.base + along * coneHeight, Math.sin(angle) * reach);
    baubles.setMatrixAt(i, matrix);
    baubles.setColorAt(i, color.set(tree.baubleColors[i % tree.baubleColors.length]));
  }
  baubles.instanceMatrix.needsUpdate = true;
  if (baubles.instanceColor) baubles.instanceColor.needsUpdate = true;
  group.add(baubles);

  const star = new THREE.Mesh(
    new THREE.OctahedronGeometry(STAR_RADIUS),
    new THREE.MeshStandardMaterial({ color: tree.star, emissive: tree.star, emissiveIntensity: 1 }),
  );
  star.name = 'christmas-tree-star';
  star.position.y = tree.height - STAR_RADIUS;
  group.add(star);

  return group;
}
