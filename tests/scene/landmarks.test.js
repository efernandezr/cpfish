import { describe, it, expect, vi } from 'vitest';
import * as THREE from 'three';
import { config } from '../../shared/config.js';
import { createLandmark, BUILT } from '../../src/scene/landmarks.js';
import { withSeason } from '../../src/game/season.js';

describe('createLandmark', () => {
  it('builds a non-empty group for every zone landmark in the config', () => {
    for (const zone of config.zones) {
      const group = createLandmark(zone.landmark);
      expect(group.children.length).toBeGreaterThan(0);
      expect(group.name).toBe(`landmark:${zone.landmark}`);
    }
  });

  it('passes the season\'s lighthouse cap to the lighthouse, and draws none with the season off', () => {
    const seasoned = withSeason(config, 'christmas');
    // The landmark is merged by material, so the cap shows as extra vertices.
    const vertices = (group) => {
      let total = 0;
      group.traverse((child) => {
        if (child.geometry) total += child.geometry.attributes.position.count;
      });
      return total;
    };
    expect(vertices(createLandmark('barn-lighthouse', seasoned.seasonal))).toBeGreaterThan(vertices(createLandmark('barn-lighthouse')));
  });

  it('hands the season to a builder and to an activate', () => {
    const seasonal = withSeason(config, 'christmas').seasonal;
    const build = vi.fn(() => new THREE.Group());
    const activate = vi.fn(() => null);
    const entry = BUILT['logo-field'];
    const saved = { ...entry };
    Object.assign(entry, { build, activate });
    try {
      createLandmark('logo-field', seasonal);
    } finally {
      Object.assign(entry, saved);
    }
    expect(build.mock.calls[0][1].seasonal).toBe(seasonal);
    expect(activate.mock.calls[0][2]).toBe(seasonal);
  });

  it('throws on an unknown landmark', () => {
    expect(() => createLandmark('lighthouse')).toThrow('Unknown landmark: lighthouse');
  });
});
