import { describe, it, expect } from 'vitest';
import { config } from '../../shared/config.js';
import { mulberry32 } from '../../src/game/scatter.js';
import { floorHeight } from '../../src/game/tank.js';
import { createSchool, stepSchool } from '../../src/game/school.js';

const { tank, floor, schooling } = config;
const schoolConfig = config.schools[0];
const STEP = 1 / 60;

function speedOf(fish) {
  return Math.hypot(fish.velocity.x, fish.velocity.y, fish.velocity.z);
}

function pairwiseMinDistance(fish) {
  let min = Infinity;
  for (let i = 0; i < fish.length; i += 1) {
    for (let j = i + 1; j < fish.length; j += 1) {
      const a = fish[i].position;
      const b = fish[j].position;
      min = Math.min(min, Math.hypot(a.x - b.x, a.y - b.y, a.z - b.z));
    }
  }
  return min;
}

function meanDistanceFrom(fish, point) {
  const total = fish.reduce((sum, f) => sum + Math.hypot(f.position.x - point.x, f.position.y - point.y, f.position.z - point.z), 0);
  return total / fish.length;
}

describe('createSchool', () => {
  it('gives the same school for the same seed', () => {
    const a = createSchool(schoolConfig, mulberry32(7));
    const b = createSchool(schoolConfig, mulberry32(7));
    expect(a).toEqual(b);
  });

  it('gives one fish per count, with a position and a velocity', () => {
    const school = createSchool(schoolConfig, mulberry32(7));
    expect(school.id).toBe(schoolConfig.id);
    expect(school.fish).toHaveLength(schoolConfig.count);
    for (const fish of school.fish) {
      expect(fish.position).toHaveProperty('x');
      expect(fish.position).toHaveProperty('y');
      expect(fish.position).toHaveProperty('z');
      expect(fish.velocity).toHaveProperty('x');
    }
  });
});

describe('stepSchool', () => {
  it('keeps every fish inside the tank walls and above the sand after 600 steps', () => {
    let school = createSchool(schoolConfig, mulberry32(11));
    const rng = mulberry32(12);
    for (let i = 0; i < 600; i += 1) {
      school = stepSchool(school, STEP, schooling, { tank, floor, threat: null, rng });
    }

    const maxX = tank.halfWidth - tank.wallMargin;
    const maxZ = tank.halfDepth - tank.wallMargin;
    for (const fish of school.fish) {
      expect(Math.abs(fish.position.x)).toBeLessThanOrEqual(maxX + 1e-6);
      expect(Math.abs(fish.position.z)).toBeLessThanOrEqual(maxZ + 1e-6);
      const minY = floorHeight(fish.position.x, fish.position.z, floor) + tank.floorClearance;
      expect(fish.position.y).toBeGreaterThanOrEqual(minY - 1e-6);
      expect(fish.position.y).toBeLessThanOrEqual(tank.ceilingY - tank.ceilingClearance + 1e-6);
    }
  });

  it('keeps every fish speed within [minSpeed, maxSpeed] after 600 steps', () => {
    let school = createSchool(schoolConfig, mulberry32(11));
    const rng = mulberry32(12);
    for (let i = 0; i < 600; i += 1) {
      school = stepSchool(school, STEP, schooling, { tank, floor, threat: null, rng });
    }

    const tolerance = 0.05;
    for (const fish of school.fish) {
      const speed = speedOf(fish);
      expect(speed).toBeGreaterThanOrEqual(schooling.minSpeed - tolerance);
      expect(speed).toBeLessThanOrEqual(schooling.maxSpeed + tolerance);
    }
  });

  it('keeps fish from bunching closer than separationRadius * 0.5 after 300 steps', () => {
    let school = createSchool(schoolConfig, mulberry32(21));
    const rng = mulberry32(22);
    for (let i = 0; i < 300; i += 1) {
      school = stepSchool(school, STEP, schooling, { tank, floor, threat: null, rng });
    }
    expect(pairwiseMinDistance(school.fish)).toBeGreaterThanOrEqual(schooling.separationRadius * 0.5);
  });

  it('flees a threat at the school center: mean distance from it grows more than with no threat', () => {
    const center = schoolConfig.center;

    let fleeing = createSchool(schoolConfig, mulberry32(31));
    const fleeRng = mulberry32(32);
    for (let i = 0; i < 60; i += 1) {
      fleeing = stepSchool(fleeing, STEP, schooling, { tank, floor, threat: center, rng: fleeRng });
    }

    let calm = createSchool(schoolConfig, mulberry32(31));
    const calmRng = mulberry32(32);
    for (let i = 0; i < 60; i += 1) {
      calm = stepSchool(calm, STEP, schooling, { tank, floor, threat: null, rng: calmRng });
    }

    expect(meanDistanceFrom(fleeing.fish, center)).toBeGreaterThan(meanDistanceFrom(calm.fish, center));
  });

  // The home-pull spring (school.js) grows without bound the farther a fish
  // gets past homeRadius, while every other steering force is bounded
  // regardless of distance from home (cohesion capped by neighborRadius,
  // separation by separationRadius, wander a constant-magnitude nudge, the
  // wall/sand/ceiling steer only active within wallMargin of the tank's own
  // edges). Past some excess distance the spring must out-pull that fixed
  // ceiling of perturbation, so the whole school is bounded near home even
  // over a long, undisturbed run: 2 * homeRadius is a generous multiple of
  // where the spring first engages, not a tight fit to one seed's numbers.
  it('keeps every fish within 2 * homeRadius of home and below the ceiling limit after 5 simulated minutes (18000 steps)', () => {
    let school = createSchool(schoolConfig, mulberry32(51));
    const rng = mulberry32(52);
    for (let i = 0; i < 60 * 60 * 5; i += 1) {
      school = stepSchool(school, STEP, schooling, { tank, floor, threat: null, rng });
    }

    const bound = schooling.homeRadius * 2;
    const ceilingLimit = tank.ceilingY - tank.ceilingClearance;
    for (const fish of school.fish) {
      const distance = Math.hypot(
        fish.position.x - schoolConfig.center.x,
        fish.position.y - schoolConfig.center.y,
        fish.position.z - schoolConfig.center.z,
      );
      expect(distance).toBeLessThanOrEqual(bound);
      expect(fish.position.y).toBeLessThanOrEqual(ceilingLimit);
    }
  }, 20000);

  it('does not mutate its input', () => {
    const school = createSchool(schoolConfig, mulberry32(41));
    const before = JSON.parse(JSON.stringify(school));
    const rng = mulberry32(42);
    stepSchool(school, STEP, schooling, { tank, floor, threat: null, rng });
    expect(school).toEqual(before);
  });
});
