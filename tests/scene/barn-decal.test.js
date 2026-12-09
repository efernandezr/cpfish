import { describe, it, expect } from 'vitest';
import * as THREE from 'three';
import { readFileSync } from 'node:fs';
import { config } from '../../shared/config.js';
import { createBarnDecal } from '../../src/scene/zone-lighthouse.js';

const decal = config.zoneModels['barn-lighthouse'].decal;
const png = readFileSync(`public${decal.url}`);
const fileAspect = png.readUInt32BE(16) / png.readUInt32BE(20);

describe('createBarnDecal', () => {
  it('is one plane with the Syngenta white wordmark, never stretched: 1 draw call', () => {
    const urls = [];
    const mesh = createBarnDecal(decal, { loadTexture: (url) => (urls.push(url), new THREE.Texture()) });
    expect(urls).toEqual([config.brand.syngentaLogo]);
    expect(mesh.isMesh).toBe(true);
    expect(mesh.children).toHaveLength(0);
    expect(mesh.material.map).toBeInstanceOf(THREE.Texture);
    expect(mesh.material.transparent).toBe(true);
    const box = new THREE.Box3().setFromBufferAttribute(mesh.geometry.attributes.position);
    const width = box.max.x - box.min.x;
    const height = box.max.y - box.min.y;
    expect(width).toBeCloseTo(decal.width, 6);
    expect(width / height).toBeCloseTo(fileAspect, 6);
  });

  it('hangs on the barn wall that faces the tank middle, with its clear space inside the wall', () => {
    const mesh = createBarnDecal(decal, { loadTexture: () => new THREE.Texture() });
    const { wall, margin, width } = decal;
    const height = width / decal.aspect;
    // The plane faces +X in the barn's own frame, just in front of the wall.
    const normal = new THREE.Vector3(0, 0, 1).applyQuaternion(mesh.quaternion);
    expect(normal.x).toBeCloseTo(1, 6);
    expect(mesh.position.x).toBeGreaterThan(wall.x);
    expect(mesh.position.x - wall.x).toBeLessThan(0.1);
    expect(Math.abs(mesh.position.z) + width / 2 + margin).toBeLessThanOrEqual(wall.halfLength);
    expect(mesh.position.y - height / 2 - margin).toBeGreaterThanOrEqual(wall.bottom);
    expect(mesh.position.y + height / 2 + margin).toBeLessThanOrEqual(wall.top);
    expect(decal.aspect).toBeCloseTo(fileAspect, 6);
  });
});
