import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';
import * as THREE from 'three';
import { config } from '../../shared/config.js';
import { createEnvironment } from '../../src/scene/environment.js';

// Snapshot of the first five sphere colliders, taken from the code before this task's change.
// If these numbers move, the rng call order changed: fix the code, not the numbers.
// Refreshed in Task 12 fix round 1 (ruling P48): the field school's avoid area changes the
// scatter's rejections, so the rocks' sizes and later spots moved.
const COLLIDER_SNAPSHOT = [
  { x: 46.567183919250965, y: -0.5724638775280522, z: -3.592632107436657, radius: 1.1215623988230643 },
  { x: -26.006656274199486, y: -1.337213693931841, z: -13.872140668332577, radius: 2.878372282560575 },
  { x: 22.738417490385473, y: -0.8076577892629762, z: 30.29678365122527, radius: 1.4446628340313699 },
  { x: 36.76072263903916, y: 0.4591322059686549, z: -8.393740215338767, radius: 1.6074605855460913 },
  { x: -24.410869205370545, y: -0.7607124321979387, z: 26.889106917195022, radius: 1.8709146683257072 },
];

describe('rock shading and rotation', () => {
  let warn;

  beforeEach(() => {
    warn = vi.spyOn(console, 'warn').mockImplementation(() => {});
  });

  afterEach(() => {
    warn.mockRestore();
  });

  it('shades the rock geometry from rockShade at the base to full color at the top', () => {
    const scene = new THREE.Scene();
    createEnvironment(scene, config);
    const rocks = scene.getObjectByName('rocks');
    expect(rocks).toBeDefined();

    const color = rocks.geometry.attributes.color;
    expect(color).toBeDefined();
    let min = Infinity;
    let max = -Infinity;
    for (let i = 0; i < color.count; i += 1) {
      min = Math.min(min, color.getX(i));
      max = Math.max(max, color.getX(i));
    }
    expect(min).toBeCloseTo(config.environment.rockShade);
    expect(max).toBeCloseTo(1);
    expect(rocks.material.vertexColors).toBe(true);
  });

  it('rotates every rock around Y only, so the dark underside always faces the sand', () => {
    const scene = new THREE.Scene();
    createEnvironment(scene, config);
    const rocks = scene.getObjectByName('rocks');

    const matrix = new THREE.Matrix4();
    const position = new THREE.Vector3();
    const rotation = new THREE.Quaternion();
    const scale = new THREE.Vector3();
    const euler = new THREE.Euler();

    for (let i = 0; i < rocks.count; i += 1) {
      rocks.getMatrixAt(i, matrix);
      matrix.decompose(position, rotation, scale);
      // 'YXZ' keeps Y as the outer angle, so a pure Y rotation always decomposes to x = 0, z = 0
      // (the default 'XYZ' order flips to a +/-PI, PI - yaw equivalent past a 90 degree yaw).
      euler.setFromQuaternion(rotation, 'YXZ');
      expect(euler.x).toBeCloseTo(0);
      expect(euler.z).toBeCloseTo(0);
    }
  });

  it('keeps the same collider list as before the shading change', () => {
    const scene = new THREE.Scene();
    const { colliders } = createEnvironment(scene, config);
    const spheres = colliders.filter((c) => c.type === 'sphere').slice(0, 5);

    expect(spheres).toHaveLength(COLLIDER_SNAPSHOT.length);
    spheres.forEach((sphere, i) => {
      expect(sphere.x).toBeCloseTo(COLLIDER_SNAPSHOT[i].x);
      expect(sphere.y).toBeCloseTo(COLLIDER_SNAPSHOT[i].y);
      expect(sphere.z).toBeCloseTo(COLLIDER_SNAPSHOT[i].z);
      expect(sphere.radius).toBeCloseTo(COLLIDER_SNAPSHOT[i].radius);
    });
  });
});

describe('Christmas rock caps', () => {
  const seasonal = { rockCap: config.christmas.rockCap };
  const build = (cfg) => {
    const scene = new THREE.Scene();
    createEnvironment(scene, cfg);
    return scene.getObjectByName('rocks');
  };

  it('adds aSnow (1 above from) and an instanced aCap (1 for the big rocks) when the season sets a cap', () => {
    const rocks = build({ ...config, seasonal });
    const { from, minSize } = config.christmas.rockCap;
    const { aSnow, aCap } = rocks.geometry.attributes;
    const position = rocks.geometry.attributes.position;
    expect(aSnow).toBeDefined();
    for (let i = 0; i < position.count; i += 1) expect(aSnow.getX(i)).toBe(position.getY(i) > from ? 1 : 0);

    expect(aCap.isInstancedBufferAttribute).toBe(true);
    const matrix = new THREE.Matrix4();
    const scale = new THREE.Vector3();
    let capped = 0;
    for (let i = 0; i < rocks.count; i += 1) {
      rocks.getMatrixAt(i, matrix);
      matrix.decompose(new THREE.Vector3(), new THREE.Quaternion(), scale);
      const big = Math.max(scale.x, scale.z) >= minSize;
      expect(aCap.getX(i)).toBe(big ? 1 : 0);
      if (big) capped += 1;
    }
    expect(capped).toBeGreaterThan(0);
    expect(capped).toBeLessThan(rocks.count);
  });

  it('adds nothing with the season off and keeps the vertex colors', () => {
    const off = build({ ...config, seasonal: null });
    const plain = build(config);
    expect(off.geometry.attributes.aSnow).toBeUndefined();
    expect(off.geometry.attributes.aCap).toBeUndefined();
    expect(off.material.onBeforeCompile).toBe(THREE.Material.prototype.onBeforeCompile);
    expect(Array.from(off.geometry.attributes.color.array)).toEqual(Array.from(plain.geometry.attributes.color.array));
  });

  it('places the rocks identically with and without the season (rng order kept)', () => {
    const on = build({ ...config, seasonal });
    const off = build({ ...config, seasonal: null });
    expect(Array.from(on.instanceMatrix.array)).toEqual(Array.from(off.instanceMatrix.array));
  });
});
