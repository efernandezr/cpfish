import * as THREE from 'three';
import { twinkleLevels } from '../game/twinkle.js';
import { makeRadialTexture } from './textures.js';

const BULB_SEGMENTS = { width: 8, height: 6 };

// One string of Christmas bulbs: one InstancedMesh of small spheres at `points` (world
// coordinates), colours cycling through lights.colors by index. The material is unlit and its
// colour is lights.glow, which brightens every instance colour past 1 so the bulbs read as lit; it
// is its own material and registers with no bloom target. update(time, still) sets each bulb's
// instance colour to its base colour scaled by its twinkle level.
// A halo layer (one Points entry per bulb, additive, coloured and dimmed with the bulb) makes the
// string read from dive distance; `doc` paints its radial texture (none in node: a plain square).
// halo: false builds no halo layer and returns halo: null (the station strings, which stay small).
export function createLightString(points, lights, { doc = typeof document === 'undefined' ? null : document, halo: withHalo = true } = {}) {
  const group = new THREE.Group();
  group.name = 'light-string';
  const material = new THREE.MeshBasicMaterial({ color: new THREE.Color(lights.glow, lights.glow, lights.glow), toneMapped: false });
  material.name = 'light-string-bulb';
  const mesh = new THREE.InstancedMesh(new THREE.SphereGeometry(lights.radius, BULB_SEGMENTS.width, BULB_SEGMENTS.height), material, points.length);
  mesh.name = 'light-string-bulbs';
  const matrix = new THREE.Matrix4();
  points.forEach((point, i) => mesh.setMatrixAt(i, matrix.makeTranslation(point.x, point.y, point.z)));
  mesh.instanceMatrix.needsUpdate = true;
  group.add(mesh);

  let halo = null;
  if (withHalo) {
    const haloGeometry = new THREE.BufferGeometry();
    haloGeometry.setAttribute('position', new THREE.Float32BufferAttribute(points.flatMap((p) => [p.x, p.y, p.z]), 3));
    haloGeometry.setAttribute('color', new THREE.Float32BufferAttribute(new Float32Array(points.length * 3), 3));
    halo = new THREE.Points(
      haloGeometry,
      new THREE.PointsMaterial({
        size: lights.halo.size,
        sizeAttenuation: true,
        map: doc ? makeRadialTexture(doc, lights.halo.inner, lights.halo.outer) : null,
        vertexColors: true,
        transparent: true,
        opacity: lights.halo.opacity,
        depthWrite: false,
        blending: THREE.AdditiveBlending,
        toneMapped: false,
      }),
    );
    halo.name = 'light-string-halo';
    halo.frustumCulled = false;
    group.add(halo);
  }

  const base = points.map((_, i) => new THREE.Color(lights.colors[i % lights.colors.length]));
  const color = new THREE.Color();
  function update(time, still) {
    const levels = twinkleLevels(time, points.length, lights, still);
    levels.forEach((level, i) => mesh.setColorAt(i, color.copy(base[i]).multiplyScalar(level)));
    mesh.instanceColor.needsUpdate = true;
    if (halo) {
      levels.forEach((_, i) => {
        color.copy(base[i]).multiplyScalar(levels[i]);
        halo.geometry.attributes.color.setXYZ(i, color.r, color.g, color.b);
      });
    }
    if (halo) halo.geometry.attributes.color.needsUpdate = true;
  }
  update(0, true);
  return { group, update, halo };
}
