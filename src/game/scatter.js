// Seeded placement so the tank looks the same for every player.

// mulberry32: a small, fast, seeded random number generator (public domain).
export function mulberry32(seed) {
  let a = seed >>> 0;
  return function next() {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function isBlocked(x, z, avoid) {
  return avoid.some((circle) => Math.hypot(x - circle.x, z - circle.z) < circle.radius);
}

export function scatter(count, rng, { halfWidth, halfDepth, avoid = [] }) {
  const points = [];
  let attempts = 0;
  while (points.length < count && attempts < count * 50) {
    attempts += 1;
    const x = (rng() * 2 - 1) * halfWidth;
    const z = (rng() * 2 - 1) * halfDepth;
    if (isBlocked(x, z, avoid)) continue;
    points.push({ x, z });
  }
  return points;
}

export function cluster(count, rng, { x, z, radius }, avoid = []) {
  const points = [];
  let attempts = 0;
  while (points.length < count && attempts < count * 50) {
    attempts += 1;
    const angle = rng() * Math.PI * 2;
    const distance = Math.sqrt(rng()) * radius;
    const px = x + Math.cos(angle) * distance;
    const pz = z + Math.sin(angle) * distance;
    if (isBlocked(px, pz, avoid)) continue;
    points.push({ x: px, z: pz });
  }
  return points;
}
