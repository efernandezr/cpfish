import { describe, it, expect, vi, beforeAll, afterAll } from 'vitest';
import * as THREE from 'three';
import { config } from '../../shared/config.js';
import { createEnvironment } from '../../src/scene/environment.js';

describe('environment bloom', () => {
  let warn;

  beforeAll(() => {
    // dressZone's GLB fetch fails in node and warns; expected here (see colliders.test.js).
    warn = vi.spyOn(console, 'warn').mockImplementation(() => {});
  });

  afterAll(() => warn.mockRestore());

  it('lights up a zone landmark as its bloom grows, and dims it again', () => {
    const scene = new THREE.Scene();
    const environment = createEnvironment(scene, config);
    const zone = config.zones.find((candidate) => candidate.landmark === 'seed-globe');
    const [light] = scene.getObjectByName(`landmark:${zone.landmark}`).userData.lightMaterials;
    expect(light.emissiveIntensity).toBe(0);
    environment.setBloom(zone.id, 1);
    expect(light.emissiveIntensity).toBeCloseTo(config.bloom.lightIntensity);
    environment.setBloom(zone.id, 0);
    expect(light.emissiveIntensity).toBe(0);
  });

  it('ignores an unknown zone', () => {
    const environment = createEnvironment(new THREE.Scene(), config);
    expect(() => environment.setBloom(99, 1)).not.toThrow();
  });
});
