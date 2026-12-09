import { describe, it, expect } from 'vitest';
import * as THREE from 'three';
import { createLightString } from '../../src/scene/light-string.js';
import { twinkleLevels } from '../../src/game/twinkle.js';
import { config } from '../../shared/config.js';

const lights = config.christmas.lights;
const points = Array.from({ length: 5 }, (_, i) => ({ x: i, y: 1, z: 0 }));

describe('createLightString', () => {
  it('builds no halo layer with halo: false', () => {
    const out = createLightString(points, lights, { halo: false });
    expect(out.halo).toBeNull();
    expect(out.group.getObjectByName('light-string-halo')).toBeUndefined();
    expect(() => out.update(0.4, false)).not.toThrow();
    expect(createLightString(points, lights).halo).not.toBeNull();
  });

  it('is a group named light-string with one instanced mesh of one sphere per point', () => {
    const { group } = createLightString(points, lights);
    expect(group.name).toBe('light-string');
    const mesh = group.children[0];
    expect(mesh).toBeInstanceOf(THREE.InstancedMesh);
    expect(mesh.count).toBe(5);
  });

  it('cycles the bulb colours: bulb 4 wears colour 0 again', () => {
    const { group } = createLightString(points, lights);
    const color = new THREE.Color();
    group.children[0].getColorAt(4, color);
    expect(color.getHex()).toBe(new THREE.Color(lights.colors[0]).getHex());
  });

  it('twinkles with the time, and holds every bulb at full colour when still', () => {
    const { group, update } = createLightString(points, lights);
    const mesh = group.children[0];
    const read = () => points.map((_, i) => mesh.getColorAt(i, new THREE.Color()).r);
    update(0.4, false);
    const moving = read();
    update(0.4, true);
    const still = read();
    expect(still[0]).toBeCloseTo(new THREE.Color(lights.colors[0]).r);
    expect(moving).not.toEqual(still);
  });

  it('has a halo layer with one entry per bulb whose colour follows the twinkle level', () => {
    const { group, update } = createLightString(points, lights);
    const halo = group.getObjectByName('light-string-halo');
    expect(halo.geometry.attributes.position.count).toBe(points.length);
    expect(halo.material.blending).toBe(THREE.AdditiveBlending);
    const colors = halo.geometry.attributes.color;
    update(0, true);
    expect(colors.getX(0)).toBeCloseTo(new THREE.Color(lights.colors[0]).r);
    update(0.4, false);
    const level = twinkleLevels(0.4, points.length, lights)[0];
    expect(colors.getX(0)).toBeCloseTo(new THREE.Color(lights.colors[0]).r * level);
  });
});
