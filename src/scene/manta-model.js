import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { paint, rodGeometry } from './part-helpers.js';
import { mantaPose } from '../game/manta-path.js';

// The manta ray (Plan 2b): one friendly ray gliding a figure eight over the middle of the tank
// (src/game/manta-path.js). One mesh, one vertex-colored material, one draw call: a flat diamond
// body with swept wing tips, thicker along its middle, deep blue on top and pale underneath, two
// round eyes and a smile on its front edge, and a thin tail. The wings flap in the vertex shader:
// each vertex rises and falls by flapAmplitude times its squared distance from the body's axis,
// the wave running out to the tips (flapLag), like the fish tail wiggle. Built one unit across
// (secondary shape numbers live here, ruling P10) and drawn manta.size across. update(time) takes
// the tank's time, so the ray holds still whenever the tank does. Soft: it has no collider.

// The right half of the outline seen from above, nose at +y; the left half mirrors it.
function outline() {
  const shape = new THREE.Shape();
  shape.moveTo(0, 0.3);
  shape.quadraticCurveTo(0.18, 0.28, 0.32, 0.12);
  shape.quadraticCurveTo(0.45, 0.02, 0.5, -0.06);
  shape.quadraticCurveTo(0.3, -0.08, 0.12, -0.24);
  shape.quadraticCurveTo(0.05, -0.3, 0, -0.3);
  shape.quadraticCurveTo(-0.05, -0.3, -0.12, -0.24);
  shape.quadraticCurveTo(-0.3, -0.08, -0.5, -0.06);
  shape.quadraticCurveTo(-0.45, 0.02, -0.32, 0.12);
  shape.quadraticCurveTo(-0.18, 0.28, 0, 0.3);
  return shape;
}

const THICKNESS = 0.04;
const BEVEL = 0.015;
// The body is this much thicker at its axis than at the wing tips.
const BULGE = 1.6;

function bodyGeometry(colors) {
  const geometry = new THREE.ExtrudeGeometry(outline(), {
    depth: THICKNESS,
    bevelEnabled: true,
    bevelThickness: BEVEL,
    bevelSize: BEVEL,
    bevelSegments: 2,
    curveSegments: 10,
  });
  geometry.translate(0, 0, -THICKNESS / 2);
  // Lay it flat: the outline's +y (the nose) becomes -Z, its thickness becomes y.
  geometry.rotateX(-Math.PI / 2);
  const position = geometry.attributes.position;
  const top = new THREE.Color(colors.top);
  const belly = new THREE.Color(colors.belly);
  const color = new Float32Array(position.count * 3);
  for (let i = 0; i < position.count; i += 1) {
    const span = Math.min(Math.abs(position.getX(i)) / 0.5, 1);
    position.setY(i, position.getY(i) * (1 + BULGE * (1 - span)));
    (position.getY(i) > 0 ? top : belly).toArray(color, i * 3);
  }
  geometry.setAttribute('color', new THREE.Float32BufferAttribute(color, 3));
  geometry.computeVertexNormals();
  return geometry;
}

function faceGeometries(colors) {
  const parts = [];
  for (const side of [-1, 1]) {
    const eye = paint(new THREE.SphereGeometry(0.04, 12, 8).toNonIndexed(), colors.eye);
    eye.translate(side * 0.085, 0.03, -0.255);
    const pupil = paint(new THREE.SphereGeometry(0.022, 10, 6).toNonIndexed(), colors.pupil);
    pupil.translate(side * 0.088, 0.035, -0.285);
    parts.push(eye, pupil);
  }
  // Half a ring turned to a smile, on the front edge under the nose.
  const smile = new THREE.TorusGeometry(0.035, 0.007, 6, 12, Math.PI).toNonIndexed();
  smile.rotateZ(Math.PI);
  smile.translate(0, 0.012, -0.31);
  parts.push(paint(smile, colors.smile));
  return parts;
}

function tailGeometry(colors) {
  return paint(rodGeometry({ x: 0, y: 0, z: 0.28 }, { x: 0, y: 0.01, z: 0.8 }, 0.01, 6).toNonIndexed(), colors.tail);
}

export function createMantaModel(manta) {
  const geometry = mergeGeometries([bodyGeometry(manta.colors), ...faceGeometries(manta.colors), tailGeometry(manta.colors)], false);
  const material = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.6, metalness: 0 });
  const uniforms = { uTime: { value: 0 } };
  material.onBeforeCompile = (shader) => {
    shader.uniforms.uTime = uniforms.uTime;
    shader.vertexShader = `uniform float uTime;\n${shader.vertexShader}`.replace(
      '#include <begin_vertex>',
      `#include <begin_vertex>
      float span = abs(position.x);
      transformed.y += sin(uTime * ${manta.flapSpeed.toFixed(3)} - span * ${manta.flapLag.toFixed(3)}) * ${manta.flapAmplitude.toFixed(3)} * span * span;`,
    );
  };
  material.customProgramCacheKey = () => 'manta-flap';

  const mesh = new THREE.Mesh(geometry, material);
  mesh.name = 'manta';
  mesh.scale.setScalar(manta.size);

  function update(time) {
    const pose = mantaPose(time, manta);
    mesh.position.set(pose.position.x, pose.position.y, pose.position.z);
    mesh.rotation.y = pose.yaw;
    uniforms.uTime.value = time;
  }
  update(0);

  return { mesh, update, uniforms };
}
