import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { turtlePose } from '../game/turtle-path.js';

// The sea turtle (Plan 4b spec 5): one friendly turtle swimming a slow loop around the tank's
// middle (src/game/turtle-path.js), in the manta ray's pattern: one mesh, one vertex-colored
// material, one draw call. A domed shell with a hexagon pattern (Plant Green core dark with Sun
// Orange core dark plates), a pale belly plate, a head with two eyes, four flippers and a stubby
// tail. The flippers row in the vertex shader: every flipper vertex carries aFlap = (its reach
// from the shoulder, its phase), and rises and sweeps with sin(uTime * flapSpeed + phase), the
// front pair and the back pair half a stroke apart. Built one unit long (secondary shape numbers
// live here, ruling P10) and drawn turtle.size long. update(time) takes the tank's time, so the
// turtle holds still whenever the tank does. Soft: no collider.

// Every part as a non-indexed geometry with a color and an aFlap attribute, so the parts merge.
function part(geometry, color, flap = () => [0, 0]) {
  const flat = geometry.index ? geometry.toNonIndexed() : geometry;
  const { position } = flat.attributes;
  const tint = new THREE.Color(color);
  const colors = new Float32Array(position.count * 3);
  const flaps = new Float32Array(position.count * 2);
  for (let i = 0; i < position.count; i += 1) {
    tint.toArray(colors, i * 3);
    const [reach, phase] = flap(position.getX(i), position.getY(i), position.getZ(i));
    flaps[i * 2] = reach;
    flaps[i * 2 + 1] = phase;
  }
  flat.setAttribute('color', new THREE.Float32BufferAttribute(colors, 3));
  flat.setAttribute('aFlap', new THREE.Float32BufferAttribute(flaps, 2));
  flat.deleteAttribute('uv');
  return flat;
}

// The shell's plates: a hexagon grid over the shell seen from above, every third cell Sun Orange,
// painted per face so the plates keep clean edges.
const PLATE = 0.11;
function hexCell(x, z) {
  const q = ((2 / 3) * x) / PLATE;
  const r = ((-1 / 3) * x + (Math.sqrt(3) / 3) * z) / PLATE;
  // Round the axial coordinates to the nearest cell.
  let rq = Math.round(q);
  let rr = Math.round(r);
  const rs = Math.round(-q - r);
  const dq = Math.abs(rq - q);
  const dr = Math.abs(rr - r);
  const ds = Math.abs(rs + q + r);
  if (dq > dr && dq > ds) rq = -rr - rs;
  else if (dr > ds) rr = -rq - rs;
  return { q: rq, r: rr };
}

function shellGeometry(colors) {
  const dome = new THREE.SphereGeometry(0.5, 28, 12, 0, Math.PI * 2, 0, Math.PI / 2).toNonIndexed();
  dome.scale(0.5, 0.42, 0.62);
  const { position } = dome.attributes;
  const shell = new THREE.Color(colors.shell);
  const plate = new THREE.Color(colors.plate);
  const tint = new Float32Array(position.count * 3);
  for (let face = 0; face < position.count; face += 3) {
    const x = (position.getX(face) + position.getX(face + 1) + position.getX(face + 2)) / 3;
    const z = (position.getZ(face) + position.getZ(face + 1) + position.getZ(face + 2)) / 3;
    const { q, r } = hexCell(x, z);
    const color = (((q - r) % 3) + 3) % 3 === 0 ? plate : shell;
    for (let k = 0; k < 3; k += 1) color.toArray(tint, (face + k) * 3);
  }
  const geometry = part(dome, colors.shell);
  geometry.setAttribute('color', new THREE.Float32BufferAttribute(tint, 3));
  return geometry;
}

function bellyGeometry(colors) {
  const plate = new THREE.SphereGeometry(0.5, 24, 6, 0, Math.PI * 2, Math.PI / 2, Math.PI / 2);
  plate.scale(0.46, 0.09, 0.58);
  return part(plate, colors.belly);
}

function headGeometries(colors) {
  const head = new THREE.SphereGeometry(0.1, 14, 10);
  head.scale(1, 0.8, 1.25);
  head.translate(0, 0.03, -0.38);
  const parts = [part(head, colors.skin)];
  for (const side of [-1, 1]) {
    const eye = new THREE.SphereGeometry(0.03, 10, 8);
    eye.translate(side * 0.065, 0.06, -0.43);
    const pupil = new THREE.SphereGeometry(0.017, 8, 6);
    pupil.translate(side * 0.078, 0.065, -0.447);
    parts.push(part(eye, colors.eye), part(pupil, colors.pupil));
  }
  return parts;
}

// A flipper: a flat paddle from its shoulder at (x, z), swept back by `sweep` and pointing out
// along `side`. Its reach from the shoulder drives the stroke; phase 0 for the front pair, PI for
// the back pair.
function flipperGeometry(colors, { x, z, length, width, sweep, phase }) {
  const side = Math.sign(x);
  const paddle = new THREE.SphereGeometry(0.5, 12, 6);
  paddle.scale(length, 0.05, width);
  paddle.translate((side * length) / 2, 0, 0);
  paddle.rotateY(-side * sweep);
  paddle.translate(x, -0.01, z);
  return part(paddle, colors.skin, (px, _py, pz) => [Math.hypot(px - x, pz - z) / length, phase]);
}

function tailGeometry(colors) {
  const tail = new THREE.ConeGeometry(0.035, 0.12, 8);
  tail.rotateX(Math.PI / 2);
  tail.translate(0, 0, 0.36);
  return part(tail, colors.skin);
}

export function createTurtleModel(turtle, floor) {
  const geometry = mergeGeometries(
    [
      shellGeometry(turtle.colors),
      bellyGeometry(turtle.colors),
      ...headGeometries(turtle.colors),
      flipperGeometry(turtle.colors, { x: -0.2, z: -0.16, length: 0.34, width: 0.13, sweep: 0.5, phase: 0 }),
      flipperGeometry(turtle.colors, { x: 0.2, z: -0.16, length: 0.34, width: 0.13, sweep: 0.5, phase: 0 }),
      flipperGeometry(turtle.colors, { x: -0.16, z: 0.22, length: 0.18, width: 0.1, sweep: 0.9, phase: Math.PI }),
      flipperGeometry(turtle.colors, { x: 0.16, z: 0.22, length: 0.18, width: 0.1, sweep: 0.9, phase: Math.PI }),
      tailGeometry(turtle.colors),
    ],
    false,
  );
  const material = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.65, metalness: 0 });
  const uniforms = { uTime: { value: 0 } };
  material.onBeforeCompile = (shader) => {
    shader.uniforms.uTime = uniforms.uTime;
    shader.vertexShader = `uniform float uTime;\nattribute vec2 aFlap;\n${shader.vertexShader}`.replace(
      '#include <begin_vertex>',
      `#include <begin_vertex>
      float stroke = sin(uTime * ${turtle.flapSpeed.toFixed(3)} + aFlap.y);
      transformed.y += stroke * ${turtle.flapAmplitude.toFixed(3)} * aFlap.x * 0.4;
      transformed.z += cos(uTime * ${turtle.flapSpeed.toFixed(3)} + aFlap.y) * ${turtle.flapAmplitude.toFixed(3)} * aFlap.x * 0.15;`,
    );
  };
  material.customProgramCacheKey = () => 'turtle-flap';

  const mesh = new THREE.Mesh(geometry, material);
  mesh.name = 'turtle';
  mesh.scale.setScalar(turtle.size);

  function update(time) {
    const pose = turtlePose(time, turtle, floor);
    mesh.position.set(pose.position.x, pose.position.y, pose.position.z);
    mesh.rotation.y = pose.yaw;
    uniforms.uTime.value = time;
  }
  update(0);

  return { mesh, update, uniforms };
}
