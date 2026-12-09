import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';

// Small geometry helpers shared by every part-built model (fish, pests, torpedoes,
// zone builders) so the same trick is not copied into each one.

// Bakes one flat color into every vertex of `geometry`, so many parts can share one
// vertex-colored material.
export function paint(geometry, colorHex) {
  const color = new THREE.Color(colorHex);
  const count = geometry.attributes.position.count;
  const array = new Float32Array(count * 3);
  for (let i = 0; i < count; i += 1) array.set([color.r, color.g, color.b], i * 3);
  geometry.setAttribute('color', new THREE.Float32BufferAttribute(array, 3));
  return geometry;
}

// Bakes a left-to-right gradient into every vertex of `geometry`: `stops` (hex colors) are spread
// evenly along x from the geometry's left edge to its right edge. Give the geometry enough
// segments along x for the middle stops to show.
export function paintGradientX(geometry, stops) {
  const colors = stops.map((hex) => new THREE.Color(hex));
  const { position } = geometry.attributes;
  geometry.computeBoundingBox();
  const { min, max } = geometry.boundingBox;
  const span = max.x - min.x || 1;
  const last = colors.length - 1;
  const color = new THREE.Color();
  const array = new Float32Array(position.count * 3);
  for (let i = 0; i < position.count; i += 1) {
    const t = ((position.getX(i) - min.x) / span) * last;
    const k = Math.min(Math.floor(t), Math.max(last - 1, 0));
    if (last === 0) color.copy(colors[0]);
    else color.lerpColors(colors[k], colors[k + 1], t - k);
    array.set([color.r, color.g, color.b], i * 3);
  }
  geometry.setAttribute('color', new THREE.Float32BufferAttribute(array, 3));
  return geometry;
}

// One named part from one geometry or a list of them, painted one color. Indexed and
// non-indexed geometries may be mixed.
export function namedPart(name, geometries, colorHex, material) {
  const list = Array.isArray(geometries) ? geometries : [geometries];
  const merged =
    list.length === 1 ? list[0] : mergeGeometries(list.map((geometry) => (geometry.index ? geometry.toNonIndexed() : geometry)), false);
  const mesh = new THREE.Mesh(paint(merged, colorHex), material);
  mesh.name = name;
  return mesh;
}

// A round rod from a to b ({ x, y, z } points).
export function rodGeometry(a, b, radius, segments = 8) {
  const direction = new THREE.Vector3(b.x - a.x, b.y - a.y, b.z - a.z);
  const geometry = new THREE.CylinderGeometry(radius, radius, direction.length(), segments);
  geometry.applyQuaternion(new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 1, 0), direction.normalize()));
  geometry.translate((a.x + b.x) / 2, (a.y + b.y) / 2, (a.z + b.z) / 2);
  return geometry;
}

// The materials a code-built landmark shares: vertex-colored opaque parts, vertex-colored parts
// that light up on bloom, and glass when the look has a glass color. The lights and the glass
// start unlit; bloom-targets.js drives their emissive intensity.
export function createZoneMaterials(name, { colors, roughness, metalness, glassOpacity, glassRoughness }) {
  const opaque = new THREE.MeshStandardMaterial({ vertexColors: true, roughness, metalness });
  opaque.name = `${name}-opaque`;
  const lights = new THREE.MeshStandardMaterial({ vertexColors: true, roughness, metalness, emissive: colors.light, emissiveIntensity: 0 });
  lights.name = `${name}-lights`;
  if (colors.glass === undefined) return { opaque, lights };
  const glass = new THREE.MeshStandardMaterial({
    color: colors.glass,
    roughness: glassRoughness,
    transparent: true,
    opacity: glassOpacity,
    depthWrite: false,
    emissive: colors.glass,
    emissiveIntensity: 0,
  });
  glass.name = `${name}-glass`;
  return { opaque, lights, glass };
}

// Scales a material's vertices by uGrowth (a { value } uniform the zone's bloom drives): toward
// each instance's own origin by default (plants built with their base at y 0), or toward a
// per-vertex base point when baseAttribute names one (many sprouts sharing one mesh).
export function applyGrowth(material, uGrowth, { baseAttribute } = {}) {
  material.onBeforeCompile = (shader) => {
    shader.uniforms.uGrowth = uGrowth;
    const header = baseAttribute ? `uniform float uGrowth;\nattribute vec3 ${baseAttribute};\n` : 'uniform float uGrowth;\n';
    const grow = baseAttribute ? `transformed = ${baseAttribute} + (transformed - ${baseAttribute}) * uGrowth;` : 'transformed *= uGrowth;';
    shader.vertexShader = `${header}${shader.vertexShader}`.replace('#include <begin_vertex>', `#include <begin_vertex>\n${grow}`);
  };
  material.customProgramCacheKey = () => `growth:${baseAttribute ?? 'origin'}`;
  return material;
}
