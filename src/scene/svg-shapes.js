import * as THREE from 'three';
import { SVGLoader } from 'three/addons/loaders/SVGLoader.js';

// SVG artwork to 3D (the Lynx logo on the drone field mast, Task 11; the Martech logo plants,
// Task 13b). Parsing needs a DOMParser: the browser's, or jsdom's in the tests.

const CURVE_SEGMENTS = 6;
// Paths under these are never drawn (a clip path's rectangle, a mask).
const HIDDEN = new Set(['defs', 'mask', 'clipPath']);

function isHidden(node) {
  for (let parent = node?.parentNode; parent; parent = parent.parentNode) if (HIDDEN.has(parent.nodeName)) return true;
  return false;
}

// Every filled shape of every drawn path in `text`, with its box (Box2, in SVG units, y down) and
// the absolute area of its outer contour, so callers can tell the parts of a logo apart.
export function svgShapesFromText(text) {
  const { paths } = new SVGLoader().parse(text);
  const entries = [];
  for (const path of paths) {
    if (isHidden(path.userData?.node)) continue;
    for (const shape of path.toShapes(true)) {
      const points = shape.getPoints(CURVE_SEGMENTS);
      entries.push({ shape, area: Math.abs(THREE.ShapeUtils.area(points)), box: new THREE.Box2().setFromPoints(points) });
    }
  }
  return entries;
}

// One ExtrudeGeometry from `shapes`, `depth` deep (world units), x and y scaled by `scale` and
// centered on `center` (SVG units; by default the middle of the shapes' own bounding box), with
// its depth centered on z 0. Pass the same center to the parts of one logo so they stay in place.
export function extrudeShapes(shapes, { depth, scale, center }) {
  const geometry = new THREE.ExtrudeGeometry(shapes, { depth, bevelEnabled: false, curveSegments: CURVE_SEGMENTS });
  let middle = center;
  if (!middle) {
    geometry.computeBoundingBox();
    const { min, max } = geometry.boundingBox;
    middle = { x: (min.x + max.x) / 2, y: (min.y + max.y) / 2 };
  }
  geometry.translate(-middle.x, -middle.y, -depth / 2);
  // SVG y runs down: flip y to stand the shapes upright, and flip z with it (a half turn about x,
  // not a mirror) so the triangle winding, which decides the lit side, stays outward. The front
  // then faces +Z.
  geometry.scale(scale, -scale, -1);
  geometry.computeBoundingBox();
  return geometry;
}
