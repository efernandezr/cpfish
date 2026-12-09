import { describe, it, expect } from 'vitest';
import * as THREE from 'three';
import { config } from '../../shared/config.js';
import { createQuizBalloons } from '../../src/scene/quiz-balloons.js';

// Just enough of a 2D canvas for the balloon's skin, recording what is painted on it.
function fakeDoc() {
  const calls = [];
  const context = {
    fillStyle: '',
    font: '',
    textAlign: '',
    textBaseline: '',
    fillRect(...args) {
      calls.push(['fillRect', this.fillStyle, ...args]);
    },
    fillText(...args) {
      calls.push(['fillText', this.fillStyle, this.font, ...args]);
    },
  };
  return { calls, doc: { createElement: () => ({ width: 0, height: 0, getContext: () => context }) } };
}

const look = config.quiz.model;
const balloons = config.quiz.balloons;
const hex = (value) => `#${value.toString(16).padStart(6, '0')}`;
const make = () => {
  const { calls, doc } = fakeDoc();
  return { models: createQuizBalloons(balloons, look, { doc }), calls };
};
const bodies = (models) => models.group.getObjectByName('quiz-balloons-bodies');
const bubbles = (models) => models.group.getObjectByName('quiz-balloon-bubbles');
const strings = (models) => models.group.getObjectByName('quiz-balloon-strings');
const instance = (mesh, index) => {
  const matrix = new THREE.Matrix4();
  mesh.getMatrixAt(index, matrix);
  const scale = new THREE.Vector3().setFromMatrixColumn(matrix, 0).length();
  const xAxis = new THREE.Vector3().setFromMatrixColumn(matrix, 0).normalize();
  return { position: new THREE.Vector3().setFromMatrixPosition(matrix), scale, xAxis };
};

describe('createQuizBalloons', () => {
  it('draws the four balloons with their knots, the four strings and the bubbles in 3 draw calls', () => {
    const { models } = make();
    expect(bodies(models).isInstancedMesh).toBe(true);
    expect(bodies(models).count).toBe(4);
    expect(bubbles(models).isInstancedMesh).toBe(true);
    expect(bubbles(models).count).toBe(4 * look.bubbles);
    expect(strings(models).isLineSegments).toBe(true);
    expect(strings(models).geometry.attributes.position.count).toBe(4 * look.stringSegments * 2);
    let drawn = 0;
    models.group.traverse((child) => {
      if (child.isMesh || child.isLine || child.isPoints || child.isSprite) drawn += 1;
    });
    expect(drawn).toBe(3);
  });

  it('shapes a glossy red balloon taller than wide with a knot under it, the yellow question mark painted into its skin', () => {
    const { models, calls } = make();
    const { geometry, material } = bodies(models);
    const box = new THREE.Box3().setFromBufferAttribute(geometry.attributes.position);
    const size = box.getSize(new THREE.Vector3());
    expect(size.x).toBeCloseTo(look.radius * 2, 1);
    expect(box.max.y).toBeCloseTo(look.radius * look.stretch, 1);
    // The knot hangs under the sphere.
    expect(box.min.y).toBeLessThan(-look.radius * look.stretch - look.knotRadius);
    expect(material.roughness).toBe(look.roughness);
    expect(material.map).toBeTruthy();
    expect(calls[0].slice(0, 2)).toEqual(['fillRect', hex(look.color)]);
    expect(calls[1].slice(0, 2)).toEqual(['fillText', hex(look.markColor)]);
    expect(calls[1][3]).toBe('?');
    expect(hex(look.color)).toBe(hex(config.brand.syngenta.energyPink.bright));
  });

  it('hangs each balloon in its corner, turned so the mark faces the tank center, bobbing within bob', () => {
    const { models } = make();
    for (const time of [0, 1.3, 4.2]) {
      models.update(time, 0);
      balloons.forEach((balloon, i) => {
        const { position, xAxis, scale } = instance(bodies(models), i);
        expect(position.x).toBeCloseTo(balloon.position.x);
        expect(position.z).toBeCloseTo(balloon.position.z);
        expect(Math.abs(position.y - balloon.position.y)).toBeLessThanOrEqual(look.bob + 1e-9);
        expect(scale).toBeCloseTo(1);
        const toCenter = new THREE.Vector3(-balloon.position.x, 0, -balloon.position.z).normalize();
        expect(xAxis.dot(toCenter)).toBeCloseTo(1, 5);
      });
    }
  });

  it('runs each string from the knot down to the sand, bowed toward the center', () => {
    const { models } = make();
    models.update(0, 0);
    const positions = strings(models).geometry.attributes.position.array;
    balloons.forEach((balloon, i) => {
      const base = i * look.stringSegments * 6;
      const top = [positions[base], positions[base + 1], positions[base + 2]];
      const bottom = positions.slice(base + (look.stringSegments - 1) * 6 + 3, base + look.stringSegments * 6);
      expect(top[0]).toBeCloseTo(balloon.position.x);
      // The top follows the knot, bobbing with the balloon.
      expect(top[1]).toBeLessThan(balloon.position.y + look.bob - look.radius * look.stretch);
      expect(top[1]).toBeGreaterThan(balloon.position.y - look.bob - look.radius * look.stretch - 1);
      expect(bottom[1]).toBeCloseTo(0);
      // The middle of the string sits nearer the tank's center than its ends.
      const middle = positions.slice(base + Math.floor(look.stringSegments / 2) * 6, base + Math.floor(look.stringSegments / 2) * 6 + 3);
      expect(Math.hypot(middle[0], middle[2])).toBeLessThan(Math.hypot(balloon.position.x, balloon.position.z) - 0.5);
    });
  });

  it('deflates an empty balloon over deflateSec to the husk size, stops its bubbles, dims a closed one, and resets', () => {
    const { models } = make();
    const huskScale = look.huskRadius / look.radius;
    models.setState(1, 'empty');
    expect(models.stateOf(1)).toBe('empty');
    models.update(1, look.deflateSec / 2);
    const half = instance(bodies(models), 0).scale;
    expect(half).toBeLessThan(1);
    expect(half).toBeGreaterThan(huskScale);
    expect(bodies(models).geometry.attributes.aHusk.getX(0)).toBeCloseTo(0.5);
    models.update(2, look.deflateSec);
    expect(instance(bodies(models), 0).scale).toBeCloseTo(huskScale);
    expect(bodies(models).geometry.attributes.aHusk.getX(0)).toBe(1);
    expect(instance(bodies(models), 1).scale).toBeCloseTo(1);
    expect(bodies(models).geometry.attributes.aHusk.getX(1)).toBe(0);
    expect(instance(bubbles(models), 0).scale).toBe(0);
    expect(instance(bubbles(models), look.bubbles).scale).toBeGreaterThan(0);
    // The husk holds still while the tank is stopped: no tank time, no change.
    models.setState(2, 'empty');
    models.update(2, 0);
    expect(instance(bodies(models), 1).scale).toBeCloseTo(1);
    // A closed balloon (the bonus dive) dims; a husk stays a husk.
    models.setState(3, 'closed');
    models.update(3, 0);
    const color = new THREE.Color();
    bodies(models).getColorAt(2, color);
    expect(color.r).toBeCloseTo(look.closedDim);
    bodies(models).getColorAt(3, color);
    expect(color.r).toBe(1);
    models.reset();
    expect(models.stateOf(1)).toBe('live');
    expect(instance(bodies(models), 0).scale).toBeCloseTo(1);
    expect(bodies(models).geometry.attributes.aHusk.getX(0)).toBe(0);
    bodies(models).getColorAt(2, color);
    expect(color.r).toBe(1);
    expect(models.setState(9, 'empty')).toBeUndefined();
    expect(models.stateOf(9)).toBeNull();
  });

  it('mixes the husk grey over the skin and wrinkles the sphere in the shader by the instance attribute', () => {
    const { models } = make();
    const shader = { uniforms: {}, vertexShader: 'void main() {\n#include <begin_vertex>\n}', fragmentShader: 'void main() {\n#include <map_fragment>\n}' };
    bodies(models).material.onBeforeCompile(shader);
    expect(shader.uniforms.uHuskColor.value.getHex()).toBe(look.huskColor);
    expect(shader.vertexShader).toContain('attribute float aHusk');
    expect(shader.vertexShader).toContain('vHusk = aHusk');
    expect(shader.fragmentShader).toContain('mix(diffuseColor.rgb, uHuskColor, vHusk)');
    expect(bodies(models).material.customProgramCacheKey()).toBe('quiz-balloon-husk');
  });
});
