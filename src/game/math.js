// Small pure math helpers shared across the rule modules. No Three.js, no DOM.

// Eases a 0 to 1 fraction with zero slope at both ends: slower near 0 and 1,
// faster through the middle. Used to ease the flow's time scale (src/game/flow.js).
export function smoothstep(t) {
  return t * t * (3 - 2 * t);
}

// Plain 3D vector helpers, shared by the rule modules that steer things (pests, torpedoes).
// Every function returns a new object and never mutates its arguments.

export function add(a, b) {
  return { x: a.x + b.x, y: a.y + b.y, z: a.z + b.z };
}

export function sub(a, b) {
  return { x: a.x - b.x, y: a.y - b.y, z: a.z - b.z };
}

export function scale(v, s) {
  return { x: v.x * s, y: v.y * s, z: v.z * s };
}

export function dot(a, b) {
  return a.x * b.x + a.y * b.y + a.z * b.z;
}

export function length(v) {
  return Math.hypot(v.x, v.y, v.z);
}

// A Three.js color number as a CSS hex string, e.g. 0xe0106a -> '#e0106a'.
export function hexColor(number) {
  return `#${number.toString(16).padStart(6, '0')}`;
}
