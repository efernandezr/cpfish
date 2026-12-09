import { describe, it, expect } from 'vitest';
import * as THREE from 'three';
import { config } from '../../shared/config.js';
import { createJellyfishModels } from '../../src/scene/jellyfish-models.js';
import { jellyPoses } from '../../src/game/jelly-drift.js';

const jellyfish = config.jellyfish;
const positionOf = (mesh, index) => {
  const matrix = new THREE.Matrix4();
  mesh.getMatrixAt(index, matrix);
  return new THREE.Vector3().setFromMatrixPosition(matrix);
};

describe('createJellyfishModels', () => {
  it('draws every jellyfish from one instanced bell and skirt: 1 draw call', () => {
    const { mesh } = createJellyfishModels(jellyfish);
    expect(mesh.isInstancedMesh).toBe(true);
    expect(mesh.count).toBe(jellyfish.count);
    let drawn = 0;
    mesh.traverse((child) => {
      if (child.isMesh) drawn += 1;
    });
    expect(drawn).toBe(1);
  });

  it('glows Energy Pink core light, translucent and additive, drawn after the water', () => {
    const { mesh } = createJellyfishModels(jellyfish);
    expect(mesh.material.color.getHex()).toBe(config.brand.syngenta.energyPink.coreLight);
    expect(mesh.material.transparent).toBe(true);
    expect(mesh.material.depthWrite).toBe(false);
    expect(mesh.material.blending).toBe(THREE.AdditiveBlending);
    expect(mesh.renderOrder).toBeGreaterThan(0);
  });

  it('gives each jellyfish its phase, and breathes the bell in the vertex shader on the tank time', () => {
    const { mesh, uniforms } = createJellyfishModels(jellyfish);
    expect([...mesh.geometry.attributes.aPhase.array]).toEqual(jellyfish.phases.map((phase) => Math.fround(phase)));
    const shader = { uniforms: {}, vertexShader: 'void main() {\n#include <begin_vertex>\n}' };
    mesh.material.onBeforeCompile(shader);
    expect(shader.uniforms.uTime).toBe(uniforms.uTime);
    expect(shader.vertexShader).toContain('attribute float aPhase;');
    expect(shader.vertexShader).toContain(jellyfish.pulseSpeed.toFixed(3));
  });

  it('drifts with the time it is given, and holds still when the time does', () => {
    const models = createJellyfishModels(jellyfish);
    models.update(17);
    jellyPoses(17, jellyfish).forEach(({ position }, i) => {
      const placed = positionOf(models.mesh, i);
      expect(placed.x).toBeCloseTo(position.x);
      expect(placed.y).toBeCloseTo(position.y);
      expect(placed.z).toBeCloseTo(position.z);
    });
    const before = positionOf(models.mesh, 2);
    models.update(17);
    expect(positionOf(models.mesh, 2).equals(before)).toBe(true);
  });
});
