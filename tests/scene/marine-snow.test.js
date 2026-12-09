import { describe, it, expect } from 'vitest';
import { config } from '../../shared/config.js';
import { mulberry32 } from '../../src/game/scatter.js';
import { createMarineSnow } from '../../src/scene/marine-snow.js';

const { tank, water } = config;

describe('createMarineSnow', () => {
  it('names the points and places every one inside the tank box', () => {
    const { points } = createMarineSnow(tank, water.snow, mulberry32(1));
    expect(points.name).toBe('marine-snow');
    const position = points.geometry.attributes.position;
    expect(position.count).toBe(water.snow.count);
    for (let i = 0; i < position.count; i += 1) {
      expect(Math.abs(position.getX(i))).toBeLessThanOrEqual(tank.halfWidth);
      expect(position.getY(i)).toBeGreaterThanOrEqual(0);
      expect(position.getY(i)).toBeLessThanOrEqual(tank.ceilingY);
      expect(Math.abs(position.getZ(i))).toBeLessThanOrEqual(tank.halfDepth);
    }
  });

  it('gives every point a phase between 0 and 2 PI', () => {
    const { points } = createMarineSnow(tank, water.snow, mulberry32(1));
    const phase = points.geometry.attributes.aPhase;
    expect(phase.count).toBe(water.snow.count);
    for (let i = 0; i < phase.count; i += 1) {
      expect(phase.getX(i)).toBeGreaterThanOrEqual(0);
      expect(phase.getX(i)).toBeLessThanOrEqual(Math.PI * 2);
    }
  });

  it('is a transparent, non-depth-writing, fogged point material', () => {
    const { points } = createMarineSnow(tank, water.snow, mulberry32(1));
    expect(points.material.transparent).toBe(true);
    expect(points.material.depthWrite).toBe(false);
    expect(points.material.fog).toBe(true);
  });

  it('does not get culled when its bounding sphere leaves the frustum edge', () => {
    const { points } = createMarineSnow(tank, water.snow, mulberry32(1));
    expect(points.frustumCulled).toBe(false);
  });

  it('sets uTime from update(time)', () => {
    const { uniforms, update } = createMarineSnow(tank, water.snow, mulberry32(1));
    update(3);
    expect(uniforms.uTime.value).toBe(3);
  });

  it('is repeatable: the same seed gives the same first position', () => {
    const { points: a } = createMarineSnow(tank, water.snow, mulberry32(42));
    const { points: b } = createMarineSnow(tank, water.snow, mulberry32(42));
    expect(a.geometry.attributes.position.getX(0)).toBe(b.geometry.attributes.position.getX(0));
    expect(a.geometry.attributes.position.getY(0)).toBe(b.geometry.attributes.position.getY(0));
    expect(a.geometry.attributes.position.getZ(0)).toBe(b.geometry.attributes.position.getZ(0));
  });
});
