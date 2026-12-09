import { describe, it, expect } from 'vitest';
import * as THREE from 'three';
import { config } from '../../shared/config.js';
import { createAquarium } from '../../src/scene/aquarium.js';

const { tank, aquarium, floor, render, lighting } = config;

describe('createAquarium', () => {
  it('adds the walls and the water surface to the scene', () => {
    const scene = new THREE.Scene();
    const { walls, surface } = createAquarium(scene, config);
    expect(scene.getObjectByName('aquarium-walls')).toBe(walls);
    expect(scene.getObjectByName('aquarium-surface')).toBe(surface);
  });

  it('stands the walls on the tank footprint, from below the lowest sand up to the ceiling', () => {
    const { walls } = createAquarium(new THREE.Scene(), config);
    walls.geometry.computeBoundingBox();
    const box = walls.geometry.boundingBox;
    expect(box.min.x).toBeCloseTo(-tank.halfWidth);
    expect(box.max.x).toBeCloseTo(tank.halfWidth);
    expect(box.min.z).toBeCloseTo(-tank.halfDepth);
    expect(box.max.z).toBeCloseTo(tank.halfDepth);
    expect(box.min.y).toBeCloseTo(aquarium.wallBottomY);
    expect(box.max.y).toBeCloseTo(tank.ceilingY);
    // floorHeight never goes below -1.5 x amplitude.
    expect(aquarium.wallBottomY).toBeLessThan(-floor.amplitude * 1.5);
  });

  it('faces every wall inward', () => {
    const { walls } = createAquarium(new THREE.Scene(), config);
    const { position, normal } = walls.geometry.attributes;
    for (let i = 0; i < position.count; i += 1) {
      const inward = -position.getX(i) * normal.getX(i) - position.getZ(i) * normal.getZ(i);
      expect(inward).toBeGreaterThan(0);
    }
  });

  it('puts the water surface at the ceiling, facing down, across the whole footprint', () => {
    const { surface } = createAquarium(new THREE.Scene(), config);
    surface.geometry.computeBoundingBox();
    const box = surface.geometry.boundingBox;
    expect(box.min.y).toBeCloseTo(tank.ceilingY);
    expect(box.max.y).toBeCloseTo(tank.ceilingY);
    expect(box.max.x).toBeCloseTo(tank.halfWidth);
    expect(box.max.z).toBeCloseTo(tank.halfDepth);
    const { normal } = surface.geometry.attributes;
    for (let i = 0; i < normal.count; i += 1) expect(normal.getY(i)).toBeCloseTo(-1);
  });

  it('fogs the walls and the surface like the rest of the tank', () => {
    const { walls, surface } = createAquarium(new THREE.Scene(), config);
    expect(walls.material.fog).toBe(true);
    expect(surface.material.fog).toBe(true);
  });

  it('moves the shimmer and the ripples with time', () => {
    const { walls, surface, update } = createAquarium(new THREE.Scene(), config);
    update(2.5);
    expect(walls.material.uniforms.uTime.value).toBe(2.5);
    expect(surface.material.uniforms.uTime.value).toBe(2.5);
  });

  it('adds a glass frame at the corners and the top edges, spanning the whole tank plus its own thickness', () => {
    const scene = new THREE.Scene();
    const { frame } = createAquarium(scene, config);
    expect(scene.getObjectByName('aquarium-frame')).toBe(frame);
    frame.geometry.computeBoundingBox();
    const box = frame.geometry.boundingBox;
    const t = aquarium.frame.thickness;
    expect(box.min.x).toBeCloseTo(-(tank.halfWidth + t / 2));
    expect(box.max.x).toBeCloseTo(tank.halfWidth + t / 2);
    expect(box.min.z).toBeCloseTo(-(tank.halfDepth + t / 2));
    expect(box.max.z).toBeCloseTo(tank.halfDepth + t / 2);
    expect(box.min.y).toBeCloseTo(aquarium.wallBottomY);
    expect(box.max.y).toBeCloseTo(tank.ceilingY + t / 2);
    expect(frame.material.fog).toBe(true);
  });

  it('carries the wall light-line and surface ripple-width uniforms from config', () => {
    const { walls, surface } = createAquarium(new THREE.Scene(), config);
    expect(walls.material.uniforms.uCausticStrength.value).toBe(aquarium.wallCausticStrength);
    expect(walls.material.uniforms.uHighlight.value.equals(new THREE.Color(lighting.warmGlow))).toBe(true);
    expect(walls.material.uniforms.uFadeEnd.value).toBe(render.causticFadeEnd);
    expect(surface.material.uniforms.uRippleLineWidth.value).toBe(aquarium.rippleLineWidth);
  });
});
