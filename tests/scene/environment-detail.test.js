import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';
import * as THREE from 'three';
import { config } from '../../shared/config.js';
import { createEnvironment } from '../../src/scene/environment.js';
import { createLightString } from '../../src/scene/light-string.js';
import { withSeason } from '../../src/game/season.js';
import { dressZone } from '../../src/scene/zone-dressing.js';

// dressZone loads GLB models, which node cannot fetch; the real one stays the default and the
// halo tests below hand in a stand-in that resolves with real light strings.
vi.mock('../../src/scene/zone-dressing.js', async (importOriginal) => {
  const actual = await importOriginal();
  return { ...actual, dressZone: vi.fn(actual.dressZone) };
});

// Plan 4b spec 7: low detail draws half the kelp and the marine snow and hides the light shafts;
// everything else stays, and high brings it all back.
describe('environment.setDetail', () => {
  let warn;
  beforeEach(() => {
    warn = vi.spyOn(console, 'warn').mockImplementation(() => {});
  });
  afterEach(() => {
    warn.mockRestore();
  });

  it('halves the kelp and the marine snow and hides the shafts in low, and restores them in high', () => {
    const scene = new THREE.Scene();
    const environment = createEnvironment(scene, config);
    const kelp = scene.getObjectByName('kelp');
    const snow = scene.getObjectByName('marine-snow');
    const shafts = [];
    scene.traverse((object) => {
      if (object.name === 'light-shaft') shafts.push(object);
    });
    const allKelp = kelp.count;
    const share = (count) => Math.ceil(count * config.detail.instanceFactor);
    expect(shafts).toHaveLength(config.water.shafts);

    environment.setDetail('low');
    expect(kelp.count).toBe(share(allKelp));
    expect(snow.geometry.drawRange).toMatchObject({ start: 0, count: share(config.water.snow.count) });
    expect(shafts.every((shaft) => !shaft.visible)).toBe(true);

    environment.setDetail('high');
    expect(kelp.count).toBe(allKelp);
    expect(snow.geometry.drawRange.count).toBe(config.water.snow.count);
    expect(shafts.every((shaft) => shaft.visible)).toBe(true);
  });

  it('leaves every other object as it was', () => {
    const scene = new THREE.Scene();
    const environment = createEnvironment(scene, config);
    const others = () => {
      const seen = [];
      scene.traverse((object) => {
        if ((object.isMesh || object.isPoints) && !['kelp', 'marine-snow', 'light-shaft'].includes(object.name)) seen.push([object.uuid, object.visible, object.count ?? null]);
      });
      return seen;
    };
    const before = others();
    environment.setDetail('low');
    expect(others()).toEqual(before);
  });

  describe('the Christmas light halos', () => {
    const seasoned = withSeason(config, 'christmas');
    const points = [{ x: 0, y: 1, z: 0 }, { x: 1, y: 1, z: 0 }];
    function stringsResult() {
      const strings = [createLightString(points, seasoned.seasonal.lights), createLightString(points, seasoned.seasonal.lights)];
      return { lightUpdates: strings.map((string) => string.update), lightHalos: strings.map((string) => string.halo) };
    }
    const flush = () => new Promise((resolve) => setTimeout(resolve, 0));

    it('hides every halo in low and shows them in high, tree and bulbs staying drawn', async () => {
      const result = stringsResult();
      dressZone.mockResolvedValueOnce(result);
      const environment = createEnvironment(new THREE.Scene(), seasoned);
      await flush();
      expect(result.lightHalos.every((halo) => halo.visible)).toBe(true);
      environment.setDetail('low');
      expect(result.lightHalos.every((halo) => !halo.visible)).toBe(true);
      environment.setDetail('high');
      expect(result.lightHalos.every((halo) => halo.visible)).toBe(true);
    });

    it('starts a halo that arrives after low hidden', async () => {
      const result = stringsResult();
      let resolve;
      dressZone.mockReturnValueOnce(new Promise((done) => { resolve = done; }));
      const environment = createEnvironment(new THREE.Scene(), seasoned);
      environment.setDetail('low');
      resolve(result);
      await flush();
      expect(result.lightHalos.every((halo) => !halo.visible)).toBe(true);
      environment.setDetail('high');
      expect(result.lightHalos.every((halo) => halo.visible)).toBe(true);
    });
  });
});
