import { describe, it, expect } from 'vitest';
import * as THREE from 'three';
import { config } from '../../shared/config.js';
import { createBloomTarget, registerLights, registerGrowth, applyBloom } from '../../src/scene/bloom-targets.js';

describe('bloom targets', () => {
  it('start at seedling growth with no lights', () => {
    expect(createBloomTarget(config.bloom)).toEqual({ growth: { value: config.bloom.seedlingGrowth }, lights: [], fields: [] });
  });

  it('register lights once each, unlit, giving dark ones the bloom light color and skipping unlit materials', () => {
    const target = createBloomTarget(config.bloom);
    const dark = new THREE.MeshStandardMaterial();
    const lamp = new THREE.MeshStandardMaterial({ emissive: 0x6fd3ff, emissiveIntensity: 2 });
    registerLights(target, [dark, lamp, dark, new THREE.MeshBasicMaterial()], config.bloom);
    expect(target.lights).toHaveLength(2);
    expect(target.lights[0]).toBe(dark);
    expect(target.lights[1]).toBe(lamp);
    expect(dark.emissive.getHex()).toBe(config.bloom.lightColor);
    expect(lamp.emissive.getHex()).toBe(0x6fd3ff);
    expect(dark.emissiveIntensity).toBe(0);
    expect(lamp.emissiveIntensity).toBe(0);
  });

  it('apply a bloom amount to the crop growth and the lights', () => {
    const target = createBloomTarget(config.bloom);
    const lamp = new THREE.MeshStandardMaterial();
    registerLights(target, [lamp], config.bloom);
    applyBloom(target, 1, config.bloom);
    expect(target.growth.value).toBeCloseTo(1);
    expect(lamp.emissiveIntensity).toBeCloseTo(config.bloom.lightIntensity);
    applyBloom(target, 0, config.bloom);
    expect(target.growth.value).toBeCloseTo(config.bloom.seedlingGrowth);
    expect(lamp.emissiveIntensity).toBe(0);
  });

  it('keep a light with its own bloom range glowing at its base and take it to its peak', () => {
    const target = createBloomTarget(config.bloom);
    const star = new THREE.MeshStandardMaterial({ emissive: 0xffaa00, emissiveIntensity: 1.2 });
    star.userData.bloomRange = { base: 1.2, peak: 2.4 };
    registerLights(target, [star], config.bloom);
    expect(star.emissiveIntensity).toBeCloseTo(1.2);
    applyBloom(target, 0.5, config.bloom);
    expect(star.emissiveIntensity).toBeCloseTo(1.8);
    applyBloom(target, 1, config.bloom);
    expect(star.emissiveIntensity).toBeCloseTo(2.4);
    applyBloom(target, 0, config.bloom);
    expect(star.emissiveIntensity).toBeCloseTo(1.2);
  });

  it('register extra growth uniforms with their own base, taken to 1 by the bloom', () => {
    const target = createBloomTarget(config.bloom);
    const plot = { value: 0 };
    registerGrowth(target, plot, 0.6);
    registerGrowth(target, plot, 0.6);
    expect(target.fields).toHaveLength(1);
    expect(plot.value).toBeCloseTo(0.6);
    applyBloom(target, 0.5, config.bloom);
    expect(plot.value).toBeCloseTo(0.8);
    applyBloom(target, 1, config.bloom);
    expect(plot.value).toBeCloseTo(1);
    applyBloom(target, 0, config.bloom);
    expect(plot.value).toBeCloseTo(0.6);
  });
});
