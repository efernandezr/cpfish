import { describe, it, expect } from 'vitest';
import * as THREE from 'three';
import { config } from '../../shared/config.js';
import { createTurtleModel } from '../../src/scene/turtle-model.js';
import { turtlePose } from '../../src/game/turtle-path.js';

const turtle = config.turtle;

describe('createTurtleModel', () => {
  it('is one vertex-colored mesh, one draw call, turtle.size long, nose toward -Z', () => {
    const { mesh } = createTurtleModel(turtle, config.floor);
    let drawn = 0;
    mesh.traverse((child) => {
      if (child.isMesh) drawn += 1;
    });
    expect(drawn).toBe(1);
    expect(mesh.material.vertexColors).toBe(true);
    expect(mesh.scale.x).toBe(turtle.size);
    const box = new THREE.Box3().setFromBufferAttribute(mesh.geometry.attributes.position);
    expect(box.max.z - box.min.z).toBeGreaterThan(0.8);
    expect(box.max.z - box.min.z).toBeLessThan(1.05);
    expect(box.min.z).toBeLessThan(-0.45);
  });

  it('wears the shell in Plant Green core dark with Sun Orange core dark plates, a pale belly and two eyes', () => {
    const { mesh } = createTurtleModel(turtle, config.floor);
    const { color } = mesh.geometry.attributes;
    const seen = new Set();
    for (let i = 0; i < color.count; i += 1) seen.add(new THREE.Color(color.getX(i), color.getY(i), color.getZ(i)).getHex());
    for (const key of ['shell', 'plate', 'belly', 'skin', 'eye', 'pupil']) expect(seen.has(turtle.colors[key]), key).toBe(true);
    expect(turtle.colors.shell).toBe(config.brand.syngenta.plantGreen.coreDark);
    expect(turtle.colors.plate).toBe(config.brand.syngenta.sunOrange.coreDark);
  });

  it('moves only the flippers in the vertex shader, on the tank time', () => {
    const { mesh, uniforms } = createTurtleModel(turtle, config.floor);
    const flap = mesh.geometry.attributes.aFlap;
    let moving = 0;
    for (let i = 0; i < flap.count; i += 1) if (flap.getX(i) > 0) moving += 1;
    expect(moving).toBeGreaterThan(0);
    expect(moving).toBeLessThan(flap.count / 2);
    const shader = { uniforms: {}, vertexShader: 'void main() {\n#include <begin_vertex>\n}' };
    mesh.material.onBeforeCompile(shader);
    expect(shader.uniforms.uTime).toBe(uniforms.uTime);
    expect(shader.vertexShader).toContain('attribute vec2 aFlap;');
    expect(shader.vertexShader).toContain(turtle.flapSpeed.toFixed(3));
  });

  it('swims the path with the time it is given, and holds still when the time does', () => {
    const model = createTurtleModel(turtle, config.floor);
    model.update(31.5);
    const pose = turtlePose(31.5, turtle, config.floor);
    expect(model.mesh.position.x).toBeCloseTo(pose.position.x);
    expect(model.mesh.position.y).toBeCloseTo(pose.position.y);
    expect(model.mesh.position.z).toBeCloseTo(pose.position.z);
    expect(model.mesh.rotation.y).toBeCloseTo(pose.yaw);
    const still = model.mesh.position.clone();
    model.update(31.5);
    expect(model.mesh.position.equals(still)).toBe(true);
    expect(model.uniforms.uTime.value).toBe(31.5);
  });
});
