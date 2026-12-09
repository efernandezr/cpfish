import { describe, it, expect } from 'vitest';
import * as THREE from 'three';
import { mergeByMaterial } from '../../src/scene/merge-by-material.js';

function sample() {
  const root = new THREE.Group();
  const red = new THREE.MeshStandardMaterial({ name: 'red' });
  const blue = new THREE.MeshStandardMaterial({ name: 'blue' });
  const box = new THREE.Mesh(new THREE.BoxGeometry(1, 1, 1), red);
  box.position.set(2, 0, 0);
  const inner = new THREE.Group();
  inner.position.set(0, 3, 0);
  inner.rotation.y = Math.PI / 4;
  const ball = new THREE.Mesh(new THREE.SphereGeometry(0.5, 8, 6), red);
  ball.position.set(0, 0, -2);
  inner.add(ball);
  const post = new THREE.Mesh(new THREE.CylinderGeometry(0.3, 0.3, 2, 8), blue);
  const sprite = new THREE.Sprite(new THREE.SpriteMaterial());
  sprite.position.set(0, 5, 0);
  const spinner = new THREE.Mesh(new THREE.BoxGeometry(0.2, 0.2, 3), red);
  spinner.name = 'spinner';
  spinner.position.set(0, 4, 0);
  spinner.userData.moving = true;
  root.add(box, inner, post, sprite, spinner);
  root.userData.lightMaterials = [blue];
  return { root, red, blue };
}

const vertices = (object) => {
  let count = 0;
  object.traverse((child) => {
    if (child.isMesh && !child.userData.moving) {
      count += child.geometry.index ? child.geometry.index.count : child.geometry.attributes.position.count;
    }
  });
  return count;
};

describe('mergeByMaterial', () => {
  it('makes one mesh per material, named after the group and the material', () => {
    const merged = mergeByMaterial(sample().root, 'landmark:test');
    expect(merged.name).toBe('landmark:test');
    const names = merged.children.filter((child) => child.isMesh && !child.userData.moving).map((mesh) => mesh.name);
    expect(names.sort()).toEqual(['landmark:test:blue', 'landmark:test:red']);
  });

  it('keeps every static triangle and the same overall shape', () => {
    const { root } = sample();
    const before = new THREE.Box3().setFromObject(root, true);
    const merged = mergeByMaterial(root, 'x');
    const after = new THREE.Box3().setFromObject(merged, true);
    expect(vertices(merged)).toBe(vertices(root));
    expect(after.min.distanceTo(before.min)).toBeLessThan(1e-6);
    expect(after.max.distanceTo(before.max)).toBeLessThan(1e-6);
  });

  it('carries sprites and moving parts over where they were, and copies userData', () => {
    const { root, red, blue } = sample();
    const merged = mergeByMaterial(root, 'x');
    const sprites = merged.children.filter((child) => child.isSprite);
    expect(sprites).toHaveLength(1);
    expect(sprites[0].position.y).toBeCloseTo(5);
    const spinner = merged.getObjectByName('spinner');
    expect(spinner.userData.moving).toBe(true);
    expect(spinner.material).toBe(red);
    expect(spinner.position.y).toBeCloseTo(4);
    expect(merged.userData.lightMaterials).toEqual([blue]);
  });

  it('leaves the original group untouched', () => {
    const { root } = sample();
    mergeByMaterial(root, 'x');
    expect(root.children).toHaveLength(5);
    expect(root.children[0].geometry.index).not.toBeNull();
  });
});
