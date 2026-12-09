import * as THREE from 'three';

// The outline of a jigsaw piece, like the glowing pieces on the game banner: a square of `size`
// with a round knob out of its top and right edges and a round socket into its left and bottom
// edges. `knob` is the knob's radius; the neck where it meets the edge is NECK of that radius
// wide on each side. Each knob or socket is a circle through the two neck points, sampled with
// ARC_STEPS straight segments, so the shape is one plain polygon that ExtrudeGeometry can bevel.
const NECK = 0.6;
const ARC_STEPS = 16;

// One edge from p0 to p1 (points { x, y }), with `bump` +1 for a knob out along the outward
// normal `out`, -1 for a socket into the piece. Returns the points after p0, ending at p1.
function edgePoints(p0, p1, out, bump, knob) {
  const length = Math.hypot(p1.x - p0.x, p1.y - p0.y);
  const u = { x: (p1.x - p0.x) / length, y: (p1.y - p0.y) / length };
  const w = { x: out.x * bump, y: out.y * bump };
  const mid = { x: (p0.x + p1.x) / 2, y: (p0.y + p1.y) / 2 };
  const neck = NECK * knob;
  const rise = Math.sqrt(knob * knob - neck * neck);
  const center = { x: mid.x + rise * w.x, y: mid.y + rise * w.y };
  // From the first neck point, round the far side of the circle, to the second neck point.
  const start = Math.PI + Math.atan2(rise, neck);
  const sweep = Math.PI + 2 * Math.atan2(rise, neck);
  const points = [];
  for (let k = 0; k <= ARC_STEPS; k += 1) {
    const angle = start - (k / ARC_STEPS) * sweep;
    const a = Math.cos(angle) * knob;
    const b = Math.sin(angle) * knob;
    points.push({ x: center.x + a * u.x + b * w.x, y: center.y + a * u.y + b * w.y });
  }
  points.push(p1);
  return points;
}

// Pure outline math, no Three.js: the polygon's points, counterclockwise, starting at the
// bottom-left corner. The square is centered on the origin (the knobs make the outline itself
// off center; puzzleGeometry centers the extruded result).
export function puzzleOutline({ size, knob }) {
  const h = size / 2;
  const corners = [
    { x: -h, y: -h },
    { x: h, y: -h },
    { x: h, y: h },
    { x: -h, y: h },
  ];
  // bottom (socket), right (knob), top (knob), left (socket)
  const edges = [
    { out: { x: 0, y: -1 }, bump: -1 },
    { out: { x: 1, y: 0 }, bump: 1 },
    { out: { x: 0, y: 1 }, bump: 1 },
    { out: { x: -1, y: 0 }, bump: -1 },
  ];
  const points = [corners[0]];
  edges.forEach((edge, i) => {
    const next = edgePoints(corners[i], corners[(i + 1) % 4], edge.out, edge.bump, knob);
    points.push(...(i === 3 ? next.slice(0, -1) : next));
  });
  return points;
}

export function puzzleShape(puzzle) {
  return new THREE.Shape(puzzleOutline(puzzle).map((p) => new THREE.Vector2(p.x, p.y)));
}

// The token: the outline extruded `depth` deep with a small bevel, centered on the origin so it
// spins about its own middle. Faces look along +Z and -Z.
export function puzzleGeometry(puzzle) {
  const geometry = new THREE.ExtrudeGeometry(puzzleShape(puzzle), {
    depth: puzzle.depth,
    bevelEnabled: true,
    bevelThickness: puzzle.bevel,
    bevelSize: puzzle.bevel,
    bevelSegments: 2,
  });
  geometry.center();
  geometry.computeVertexNormals();
  return geometry;
}
