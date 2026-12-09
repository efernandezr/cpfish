import { describe, it, expect } from 'vitest';
import * as THREE from 'three';
import { config } from '../../shared/config.js';
import { mulberry32 } from '../../src/game/scatter.js';
import { createSchool } from '../../src/game/school.js';
import { createFishSchoolMesh } from '../../src/scene/fish-models.js';

const schoolConfig = config.schools[0];

function triangleCount(geometry) {
  return geometry.index ? geometry.index.count / 3 : geometry.attributes.position.count / 3;
}

describe('createFishSchoolMesh', () => {
  it('builds fish-bodies (instance-colored) and fish-eyes (not instance-colored), both with one instance per fish', () => {
    const rng = mulberry32(3);
    const { group } = createFishSchoolMesh(schoolConfig, rng);

    const bodies = group.getObjectByName('fish-bodies');
    const eyes = group.getObjectByName('fish-eyes');
    expect(bodies).toBeDefined();
    expect(eyes).toBeDefined();
    expect(bodies.count).toBe(schoolConfig.count);
    expect(eyes.count).toBe(schoolConfig.count);
    expect(bodies.instanceColor).not.toBeNull();
    expect(eyes.instanceColor).toBeNull();
  });

  it('writes each fish position into instance 0 of both meshes on update', () => {
    const rng = mulberry32(3);
    const { group, update } = createFishSchoolMesh(schoolConfig, rng);
    const school = createSchool(schoolConfig, mulberry32(9));

    update(school, 0);

    const bodies = group.getObjectByName('fish-bodies');
    const eyes = group.getObjectByName('fish-eyes');
    const matrix = new THREE.Matrix4();
    const position = new THREE.Vector3();
    const rotation = new THREE.Quaternion();
    const scale = new THREE.Vector3();

    bodies.getMatrixAt(0, matrix);
    matrix.decompose(position, rotation, scale);
    expect(position.x).toBeCloseTo(school.fish[0].position.x);
    expect(position.y).toBeCloseTo(school.fish[0].position.y);
    expect(position.z).toBeCloseTo(school.fish[0].position.z);

    eyes.getMatrixAt(0, matrix);
    matrix.decompose(position, rotation, scale);
    expect(position.x).toBeCloseTo(school.fish[0].position.x);
    expect(position.y).toBeCloseTo(school.fish[0].position.y);
    expect(position.z).toBeCloseTo(school.fish[0].position.z);
  });

  it('keeps one fish worth of geometry (body plus eyes) at or under 600 triangles', () => {
    const rng = mulberry32(3);
    const { group } = createFishSchoolMesh(schoolConfig, rng);
    const bodies = group.getObjectByName('fish-bodies');
    const eyes = group.getObjectByName('fish-eyes');
    const total = triangleCount(bodies.geometry) + triangleCount(eyes.geometry);
    expect(total).toBeLessThanOrEqual(600);
  });
});

describe('the fish in low detail (Plan 4b)', () => {
  it('draws half the fish, bodies and eyes together, and all of them again in high', () => {
    const fish = createFishSchoolMesh(schoolConfig, mulberry32(3));
    const bodies = fish.group.getObjectByName('fish-bodies');
    const eyes = fish.group.getObjectByName('fish-eyes');
    fish.setDetail('low', config.detail.instanceFactor);
    expect([bodies.count, eyes.count]).toEqual([schoolConfig.count / 2, schoolConfig.count / 2]);
    fish.setDetail('high', config.detail.instanceFactor);
    expect([bodies.count, eyes.count]).toEqual([schoolConfig.count, schoolConfig.count]);
  });
});
