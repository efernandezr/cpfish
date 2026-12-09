import { describe, it, expect } from 'vitest';
import * as THREE from 'three';
import { config } from '../../shared/config.js';
import { createMantaModel } from '../../src/scene/manta-model.js';
import { mantaPose } from '../../src/game/manta-path.js';

const manta = config.manta;

describe('createMantaModel', () => {
  it('is one vertex-colored mesh, one draw call', () => {
    const { mesh } = createMantaModel(manta);
    let drawn = 0;
    mesh.traverse((child) => {
      if (child.isMesh) drawn += 1;
    });
    expect(drawn).toBe(1);
    expect(mesh.material.vertexColors).toBe(true);
    expect(mesh.geometry.attributes.color.count).toBe(mesh.geometry.attributes.position.count);
  });

  it('spans manta.size across its wings, nose toward -Z and the tail behind', () => {
    const { mesh } = createMantaModel(manta);
    const box = new THREE.Box3().setFromBufferAttribute(mesh.geometry.attributes.position);
    expect(box.max.x - box.min.x).toBeGreaterThan(1);
    expect(box.max.x - box.min.x).toBeLessThan(1.05);
    expect(box.min.z).toBeLessThan(-0.3);
    expect(box.max.z).toBeGreaterThan(0.75);
    expect(mesh.scale.x).toBe(manta.size);
  });

  it('is deep blue on top and pale underneath, with white eyes', () => {
    const { mesh } = createMantaModel(manta);
    const colors = new Set();
    const { color } = mesh.geometry.attributes;
    for (let i = 0; i < color.count; i += 1) colors.add(new THREE.Color(color.getX(i), color.getY(i), color.getZ(i)).getHex());
    for (const key of ['top', 'belly', 'eye', 'pupil', 'smile', 'tail']) expect(colors.has(manta.colors[key]), key).toBe(true);
  });

  it('flies the path with the time it is given, and holds still when the time does', () => {
    const model = createMantaModel(manta);
    model.update(12.5);
    const pose = mantaPose(12.5, manta);
    expect(model.mesh.position.x).toBeCloseTo(pose.position.x);
    expect(model.mesh.position.y).toBeCloseTo(pose.position.y);
    expect(model.mesh.position.z).toBeCloseTo(pose.position.z);
    expect(model.mesh.rotation.y).toBeCloseTo(pose.yaw);
    expect(model.uniforms.uTime.value).toBe(12.5);
    const still = model.mesh.position.clone();
    model.update(12.5);
    expect(model.mesh.position.equals(still)).toBe(true);
  });

  it('flaps its wings in the vertex shader on the tank time, more toward the tips', () => {
    const { mesh, uniforms } = createMantaModel(manta);
    const shader = { uniforms: {}, vertexShader: 'void main() {\n#include <begin_vertex>\n}' };
    mesh.material.onBeforeCompile(shader);
    expect(shader.uniforms.uTime).toBe(uniforms.uTime);
    expect(shader.vertexShader).toContain('uniform float uTime;');
    expect(shader.vertexShader).toContain('abs(position.x)');
    expect(shader.vertexShader).toContain(manta.flapSpeed.toFixed(3));
    expect(shader.vertexShader).toContain(manta.flapAmplitude.toFixed(3));
  });
});
