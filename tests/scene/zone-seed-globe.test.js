import { describe, it, expect, vi } from 'vitest';
import * as THREE from 'three';
import { config } from '../../shared/config.js';
import { buildSeedGlobe, seedGlobeColliders, isLand, snowGlobeFlakePositions } from '../../src/scene/zone-seed-globe.js';
import { createLandmark, landmarkColliders } from '../../src/scene/landmarks.js';
import { createEnvironment } from '../../src/scene/environment.js';
import { worstOutside } from '../helpers/zone-test-helpers.js';

const look = config.zoneModels['seed-globe'];
const SOLID = ['globe-ball', 'globe-pedestal', 'globe-meridian', 'globe-equator', 'globe-axle'];
const toRad = (degrees) => (degrees * Math.PI) / 180;

describe('buildSeedGlobe', () => {
  it('names every part; the ball and the sprouts are the moving parts', () => {
    const globe = buildSeedGlobe(look);
    expect(globe.name).toBe('seed-globe');
    for (const name of [...SOLID, 'globe-sprouts']) expect(globe.getObjectByName(name), name).toBeDefined();
    for (const name of ['globe-ball', 'globe-sprouts']) {
      const mesh = globe.getObjectByName(name);
      expect(mesh.userData.moving, name).toBe(true);
      expect(mesh.position.y, name).toBeCloseTo(look.globe.centerY);
    }
  });

  it('paints land and ocean on the ball, and plants every sprout on land', () => {
    const colors = buildSeedGlobe(look).getObjectByName('globe-ball').geometry.attributes.color;
    const land = new THREE.Color(look.colors.land);
    let landCount = 0;
    for (let i = 0; i < colors.count; i += 1) if (Math.abs(colors.getX(i) - land.r) < 1e-6 && Math.abs(colors.getY(i) - land.g) < 1e-6) landCount += 1;
    expect(landCount / colors.count).toBeGreaterThan(0.2);
    expect(landCount / colors.count).toBeLessThan(0.6);
    for (const spot of look.sprouts.spots) expect(isLand(toRad(spot.lat), toRad(spot.lon), look.globe.land), JSON.stringify(spot)).toBe(true);
  });

  it('roots the sprouts on the surface, growing outward from their own base', () => {
    const globe = buildSeedGlobe(look);
    const sprouts = globe.getObjectByName('globe-sprouts');
    const { position, growthBase } = sprouts.geometry.attributes;
    const base = new THREE.Vector3();
    const point = new THREE.Vector3();
    for (let i = 0; i < position.count; i += 1) {
      base.fromBufferAttribute(growthBase, i);
      point.fromBufferAttribute(position, i);
      expect(Math.abs(base.length() - look.globe.radius)).toBeLessThan(0.1);
      expect(point.length()).toBeGreaterThan(look.globe.radius - 0.25);
    }
    const [growth] = globe.userData.growth;
    expect(growth.base).toBe(look.sprouts.growth);
    const shader = { uniforms: {}, vertexShader: '#include <begin_vertex>' };
    sprouts.material.onBeforeCompile(shader);
    expect(shader.uniforms.uGrowth).toBe(growth.uniform);
    expect(shader.vertexShader).toContain('growthBase');
  });

  it('lights the equator ring on bloom', () => {
    const globe = buildSeedGlobe(look);
    expect(globe.userData.lightMaterials).toContain(globe.getObjectByName('globe-equator').material);
  });
});

describe('seedGlobeColliders', () => {
  it('covers the ball, its rings and axle, and the pedestal; the sprouts stay soft', () => {
    const colliders = seedGlobeColliders(look);
    expect(colliders.map((c) => c.type)).toEqual(['sphere', 'cylinder']);
    const globe = buildSeedGlobe(look);
    for (const name of SOLID) expect(worstOutside(globe.getObjectByName(name), colliders), name).toBeLessThanOrEqual(0.05);
  });
});

describe('the dressed globe in the tank', () => {
  it('merges the static parts by material, keeps the ball and the sprouts apart, and matches its colliders', () => {
    const landmark = createLandmark('seed-globe');
    const fixed = landmark.children.filter((child) => child.isMesh && !child.userData.moving);
    expect(fixed.length).toBe(new Set(fixed.map((mesh) => mesh.material)).size);
    expect(fixed.length).toBeLessThanOrEqual(2);
    expect(landmark.getObjectByName('globe-ball')).toBeDefined();
    expect(landmark.getObjectByName('globe-sprouts')).toBeDefined();
    expect(landmarkColliders('seed-globe')).toEqual(seedGlobeColliders(look));
  });

  it('turns the ball and its sprouts together about the tilted axis, once per spinSec of tank time', () => {
    const landmark = createLandmark('seed-globe');
    const ball = landmark.getObjectByName('globe-ball');
    const sprouts = landmark.getObjectByName('globe-sprouts');
    const axis = new THREE.Vector3(-Math.sin(look.globe.tilt), Math.cos(look.globe.tilt), 0);
    landmark.userData.update(look.globe.spinSec / 4);
    const quarter = ball.quaternion.clone();
    expect(sprouts.quaternion.angleTo(quarter)).toBeLessThan(1e-9);
    expect(new THREE.Vector3(0, 1, 0).applyQuaternion(quarter).distanceTo(axis)).toBeLessThan(1e-9);
    landmark.userData.update(look.globe.spinSec / 4);
    expect(ball.quaternion.angleTo(quarter)).toBeLessThan(1e-9);
    landmark.userData.update(0);
    const start = ball.quaternion.clone();
    landmark.userData.update(look.globe.spinSec);
    expect(ball.quaternion.angleTo(start)).toBeLessThan(1e-6);
    expect(quarter.angleTo(start)).toBeGreaterThan(0.1);
  });

  it('grows the sprouts with the zone bloom', () => {
    const warn = vi.spyOn(console, 'warn').mockImplementation(() => {});
    const scene = new THREE.Scene();
    const environment = createEnvironment(scene, config);
    const zone = config.zones.find((candidate) => candidate.landmark === 'seed-globe');
    const [{ uniform }] = scene.getObjectByName('landmark:seed-globe').userData.growth;
    expect(uniform.value).toBeCloseTo(look.sprouts.growth);
    environment.setBloom(zone.id, 1);
    expect(uniform.value).toBeCloseTo(1);
    environment.setBloom(zone.id, 0);
    expect(uniform.value).toBeCloseTo(look.sprouts.growth);
    warn.mockRestore();
  });
});

describe('the Christmas snow globe', () => {
  const { snowGlobe } = config.christmas;
  const seasonal = config.christmas;
  const dome = look.globe.radius * snowGlobe.radiusFactor;

  it('adds nothing with the season off', () => {
    const globe = buildSeedGlobe(look);
    expect(globe.getObjectByName('christmas-snow-globe')).toBeUndefined();
    expect(globe.getObjectByName('christmas-globe-flakes')).toBeUndefined();
  });

  it('builds a transparent dome over the ball and one Points of flakes, both outside the merge', () => {
    const globe = buildSeedGlobe(look, { seasonal });
    const glass = globe.getObjectByName('christmas-snow-globe');
    const flakes = globe.getObjectByName('christmas-globe-flakes');
    expect(glass.material.transparent).toBe(true);
    expect(glass.material.opacity).toBe(snowGlobe.glassOpacity);
    expect(glass.material.depthWrite).toBe(false);
    expect(glass.geometry.parameters.radius).toBeCloseTo(dome);
    expect(glass.position.y).toBeCloseTo(look.globe.centerY);
    expect(flakes.isPoints).toBe(true);
    expect(flakes.geometry.attributes.position.count).toBe(snowGlobe.flakes);
    expect(flakes.material.size).toBe(snowGlobe.flakeSize);
    expect(glass.userData.moving && flakes.userData.moving).toBe(true);
    const merged = createLandmark('seed-globe', seasonal);
    expect(merged.getObjectByName('christmas-snow-globe')).toBeDefined();
    expect(merged.getObjectByName('christmas-globe-flakes')).toBeDefined();
  });

  it('encloses the rings and the tallest flag tip', () => {
    expect(dome).toBeGreaterThan(look.globe.radius + look.rings.gap + 2 * look.rings.tube);
    const { height, flagWidth, pole } = look.sprouts;
    const tip = look.globe.radius - 0.05 + Math.hypot(height, flagWidth + pole);
    expect(dome).toBeGreaterThan(tip);
  });

  it('keeps every flake visible outside the ball and inside the dome at all times, bob extremes included', () => {
    // sin(time * 0.7 + 1.3 i) hits its extremes for some flakes at these times
    for (const time of [0, 7.3, 123.4, Math.PI / 1.4, (3 * Math.PI) / 1.4]) {
      const positions = snowGlobeFlakePositions(snowGlobe, look, time);
      expect(positions.length).toBe(snowGlobe.flakes * 3);
      for (let i = 0; i < snowGlobe.flakes; i += 1) {
        const distance = Math.hypot(positions[i * 3], positions[i * 3 + 1], positions[i * 3 + 2]);
        expect(distance, `flake ${i} at ${time}`).toBeGreaterThan(look.globe.radius);
        expect(distance, `flake ${i} at ${time}`).toBeLessThan(dome);
      }
    }
  });

  it('swirls the flakes from the tank time through the activate update', () => {
    const landmark = createLandmark('seed-globe', seasonal);
    const flakes = landmark.getObjectByName('christmas-globe-flakes');
    landmark.userData.update(0);
    const before = Float32Array.from(flakes.geometry.attributes.position.array);
    landmark.userData.update(5);
    const after = flakes.geometry.attributes.position.array;
    expect(after).not.toEqual(before);
    expect(after).toBe(flakes.geometry.attributes.position.array);
    expect(Array.from(after)).toEqual(Array.from(snowGlobeFlakePositions(snowGlobe, look, 5)));
  });
});
