import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';
import * as THREE from 'three';
import { config } from '../../shared/config.js';
import { withSeason } from '../../src/game/season.js';
import { floorHeight } from '../../src/game/tank.js';
import { closestPointOnCollider } from '../../src/game/collision.js';
import { createChristmasTree } from '../../src/scene/christmas-tree.js';
import { createEnvironment } from '../../src/scene/environment.js';

const season = withSeason(config, 'christmas');
const look = season.seasonal.tree;
const spot = season.seasonal.trees[0];
// One tree's full look, as the tests below read it.
const tree = { ...look, ...spot };
const baubleCount = (s) => Math.round(look.baubles * s.height / 6);

describe('createChristmasTree', () => {
  const group = createChristmasTree(look, spot, config.floor);

  it('is a group named christmas-tree', () => {
    expect(group.isGroup).toBe(true);
    expect(group.name).toBe('christmas-tree');
  });

  it('stacks one cone per tier, narrowing upward', () => {
    const cones = group.children.filter((child) => child.name === 'christmas-tree-tier');
    expect(cones).toHaveLength(tree.tiers);
    const radii = cones.map((cone) => cone.geometry.parameters.radius);
    const ys = cones.map((cone) => cone.position.y);
    for (let i = 1; i < cones.length; i += 1) {
      expect(radii[i]).toBeLessThan(radii[i - 1]);
      expect(ys[i]).toBeGreaterThan(ys[i - 1]);
    }
    expect(radii[0]).toBeCloseTo(spot.baseRadius, 5);
  });

  it('holds the configured number of baubles as one instanced mesh', () => {
    const baubles = group.getObjectByName('christmas-tree-baubles');
    expect(baubles.isInstancedMesh).toBe(true);
    expect(baubles.count).toBe(baubleCount(spot));
    const small = createChristmasTree(look, season.seasonal.trees[1], config.floor).getObjectByName('christmas-tree-baubles');
    expect(small.count).toBe(baubleCount(season.seasonal.trees[1]));
    expect(small.count).toBeLessThan(baubles.count);
  });

  it('has one emissive star', () => {
    const stars = group.children.filter((child) => child.name === 'christmas-tree-star');
    expect(stars).toHaveLength(1);
    expect(stars[0].material.emissive.getHex()).toBe(look.star);
  });

  it('stands on the floor at its spot and is about tree.height tall', () => {
    expect(group.position.x).toBe(tree.at.x);
    expect(group.position.z).toBe(tree.at.z);
    const floorY = floorHeight(tree.at.x, tree.at.z, config.floor);
    expect(group.position.y).toBeCloseTo(floorY, 5);
    group.updateMatrixWorld(true);
    const box = new THREE.Box3().setFromObject(group);
    expect(box.min.y).toBeCloseTo(floorY, 1);
    expect(box.max.y - box.min.y).toBeCloseTo(tree.height, 0);
  });

  it('places the baubles the same way every time', () => {
    const a = createChristmasTree(look, spot, config.floor).getObjectByName('christmas-tree-baubles');
    const b = createChristmasTree(look, spot, config.floor).getObjectByName('christmas-tree-baubles');
    expect(Array.from(a.instanceMatrix.array)).toEqual(Array.from(b.instanceMatrix.array));
  });
});

describe('the tree in the tank', () => {
  let warn;
  beforeEach(() => {
    warn = vi.spyOn(console, 'warn').mockImplementation(() => {});
  });
  afterEach(() => warn.mockRestore());

  it('builds three trees with the season and none without', () => {
    const on = new THREE.Scene();
    createEnvironment(on, season);
    const found = [];
    on.traverse((o) => { if (o.name === 'christmas-tree') found.push(o); });
    expect(found).toHaveLength(3);
    expect(Math.max(...season.seasonal.trees.map((t) => t.height))).toBeCloseTo(10, 0);
    const off = new THREE.Scene();
    createEnvironment(off, config);
    expect(off.getObjectByName('christmas-tree')).toBeUndefined();
    const none = new THREE.Scene();
    createEnvironment(none, withSeason(config, null));
    expect(none.getObjectByName('christmas-tree')).toBeUndefined();
  });

  it('adds no colliders', () => {
    const withTree = createEnvironment(new THREE.Scene(), season).colliders.length;
    const without = createEnvironment(new THREE.Scene(), { ...season, seasonal: { ...season.seasonal, tree: null, trees: [] } }).colliders.length;
    expect(withTree).toBe(without);
  });

  it('stands every tree clear of the spawn, the pieces and every collider', () => {
    const { colliders } = createEnvironment(new THREE.Scene(), season);
    for (const t of season.seasonal.trees) {
      const { x, z } = t.at;
      expect(Math.hypot(x - config.sub.spawn.x, z - config.sub.spawn.z)).toBeGreaterThanOrEqual(config.environment.spawnAvoidRadius);
      for (const piece of config.pieces) {
        const d = Math.hypot(x - piece.position.x, z - piece.position.z);
        expect(d, `piece ${piece.id}`).toBeGreaterThanOrEqual(config.environment.pieceAvoidRadius + t.baseRadius);
      }
      const base = { x, y: floorHeight(x, z, config.floor) + 0.5, z };
      for (const collider of colliders) {
        const closest = closestPointOnCollider(base, collider);
        const gap = Math.hypot(base.x - closest.x, base.y - closest.y, base.z - closest.z);
        expect(gap, JSON.stringify(collider)).toBeGreaterThanOrEqual(t.baseRadius);
      }
    }
  });

  it("keeps every tree's base circle off the sub's straight path from the spawn toward -z", () => {
    const { x: sx, z: sz } = config.sub.spawn;
    for (const t of season.seasonal.trees) {
      // The path is the half-line x = spawn.x, z <= spawn.z. Its distance to the tree's centre:
      const d = t.at.z <= sz ? Math.abs(t.at.x - sx) : Math.hypot(t.at.x - sx, t.at.z - sz);
      expect(d, JSON.stringify(t.at)).toBeGreaterThan(t.baseRadius);
    }
  });

  it("puts every tree inside the title camera's orbit, around the sub's spawn", () => {
    for (const t of season.seasonal.trees) {
      expect(Math.hypot(t.at.x - config.sub.spawn.x, t.at.z - config.sub.spawn.z)).toBeLessThan(config.titleCamera.radius);
    }
  });
});
