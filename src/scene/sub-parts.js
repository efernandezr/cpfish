import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';

// Part builders for the sub. Each returns one named Object3D in the sub's own
// frame: nose toward -Z, up +Y, right +X, origin at the hull's center line.
// sub-model.js assembles them and animates the moving parts.

// Hull profile: a superellipse nose that is fullest just behind the middle,
// then a cosine taper to a small tail cap where the propeller shaft leaves.
export const HULL = {
  nose: -2.05,
  widest: 0.15,
  tail: 1.72,
  radius: 1,
  tailRadius: 0.3,
  noseRoundness: 2.3,
  capLength: 0.16,
};

export function hullRadius(z) {
  const { nose, widest, tail, radius, tailRadius, noseRoundness: p } = HULL;
  if (z <= widest) {
    const u = Math.min(1, (widest - z) / (widest - nose));
    return radius * (1 - u ** p) ** (1 / p);
  }
  const v = Math.min(1, (z - widest) / (tail - widest));
  return tailRadius + (radius - tailRadius) * Math.cos((v * Math.PI) / 2);
}

function hullSlope(z) {
  const h = 0.001;
  return (hullRadius(z + h) - hullRadius(z - h)) / (2 * h);
}

// A point on the hull surface and its outward normal. angle 0 is the right
// side (+X), PI / 2 the top; side -1 mirrors to the left.
function hullSurface(z, angle, side = 1) {
  const r = hullRadius(z);
  const radial = new THREE.Vector3(side * Math.cos(angle), Math.sin(angle), 0);
  const point = radial.clone().multiplyScalar(r).setZ(z);
  const normal = new THREE.Vector3(radial.x, radial.y, -hullSlope(z)).normalize();
  return { point, normal };
}

const cssColor = (hex) => `#${new THREE.Color(hex).getHexString()}`;
const FORWARD_Z = new THREE.Vector3(0, 0, 1);
const UP = new THREE.Vector3(0, 1, 0);

// Every material the parts share, from config.subModel's colors, finish and blink.
export function createSubMaterials({ colors, finish, blink }) {
  const standard = (color, surface, extra = {}) =>
    new THREE.MeshStandardMaterial({ color, roughness: surface.roughness, metalness: surface.metalness, ...extra });
  return {
    hull: standard(colors.hull, finish.hull),
    trim: standard(colors.trim, finish.trim),
    metal: standard(colors.metal, finish.metal),
    accent: standard(colors.accent, finish.accent),
    face: standard(colors.lamp, finish.face),
    glass: standard(colors.glass, finish.glass, {
      transparent: true,
      opacity: finish.glass.opacity,
      depthWrite: false,
    }),
    porthole: standard(new THREE.Color(colors.trim).multiplyScalar(finish.porthole.darken), finish.glass, {
      emissive: colors.lamp,
      emissiveIntensity: finish.porthole.glow,
    }),
    lens: new THREE.MeshStandardMaterial({ color: colors.lamp, emissive: colors.lamp, emissiveIntensity: finish.lens.glow }),
    beacon: standard(colors.accent, finish.accent, { emissive: colors.accent, emissiveIntensity: blink.off }),
    shine: new THREE.MeshBasicMaterial({ color: 0xffffff, transparent: true, opacity: finish.shine.opacity, depthWrite: false }),
    beam: beamMaterial(colors.lamp, finish.beam.opacity),
    // The logo sticker's map is set once the fallback text or the real logo is
    // ready (buildDecal, sub-model.js); both sides share this one material.
    logo: new THREE.MeshStandardMaterial({
      transparent: true,
      depthWrite: false,
      polygonOffset: true,
      polygonOffsetFactor: -2,
      roughness: finish.logo.roughness,
      metalness: finish.logo.metalness,
    }),
    stripe: new THREE.MeshStandardMaterial({
      vertexColors: true,
      roughness: finish.stripe.roughness,
      metalness: finish.stripe.metalness,
      side: THREE.DoubleSide,
    }),
  };
}

function mesh(geometry, material, name) {
  const object = new THREE.Mesh(geometry, material);
  if (name) object.name = name;
  return object;
}

function group(name, ...children) {
  const object = new THREE.Group();
  object.name = name;
  if (children.length) object.add(...children);
  return object;
}

// A round rod from a to b.
function rod(a, b, radius, material, segments = 8) {
  const direction = new THREE.Vector3().subVectors(b, a);
  const object = mesh(new THREE.CylinderGeometry(radius, radius, direction.length(), segments), material);
  object.position.copy(a).add(b).multiplyScalar(0.5);
  object.quaternion.setFromUnitVectors(UP, direction.normalize());
  return object;
}

// Lathe points run along Y; rotating the geometry turns Y into Z (nose at -Z).
function latheAlongZ(points, segments) {
  const geometry = new THREE.LatheGeometry(points, segments);
  geometry.rotateX(Math.PI / 2);
  return geometry;
}

export function buildHull(materials) {
  const { nose, widest, tail, tailRadius, capLength } = HULL;
  const points = [];
  const noseSteps = 22;
  for (let i = 0; i <= noseSteps; i += 1) {
    // Denser near the tip, where the curve turns fastest.
    const z = widest - (widest - nose) * Math.cos(((i / noseSteps) * Math.PI) / 2);
    points.push(new THREE.Vector2(hullRadius(z), z));
  }
  points[0].x = 0;
  const tailSteps = 14;
  for (let i = 1; i <= tailSteps; i += 1) {
    const z = widest + ((tail - widest) * i) / tailSteps;
    points.push(new THREE.Vector2(hullRadius(z), z));
  }
  const capSteps = 6;
  for (let i = 1; i <= capSteps; i += 1) {
    const angle = ((i / capSteps) * Math.PI) / 2;
    points.push(new THREE.Vector2(tailRadius * Math.cos(angle), tail + capLength * Math.sin(angle)));
  }
  return mesh(latheAlongZ(points, 48), materials.hull, 'hull');
}

// A raised band that follows the hull's curve, so it reads as trim, not a hoop.
function hullBand(z0, halfWidth, height, material) {
  const points = [];
  const steps = 8;
  for (let i = 0; i <= steps; i += 1) {
    const u = i / steps;
    const z = z0 - halfWidth + 2 * halfWidth * u;
    points.push(new THREE.Vector2(hullRadius(z) - 0.004 + height * Math.sin(Math.PI * u) ** 0.35, z));
  }
  return mesh(latheAlongZ(points, 48), material);
}

export function buildHullBands(materials) {
  return group(
    'hull-bands',
    hullBand(-1.42, 0.08, 0.035, materials.trim),
    hullBand(0.02, 0.1, 0.04, materials.trim),
    hullBand(1.6, 0.07, 0.03, materials.trim),
  );
}

// The cockpit: a short yellow collar rising out of the hull, a deck, the glass on top.
export const COCKPIT = { z: -0.6, radius: 0.66, baseY: 1.03 };

export function buildDome(materials) {
  const { z, radius, baseY } = COCKPIT;
  const glass = mesh(new THREE.SphereGeometry(radius, 36, 14, 0, Math.PI * 2, 0, Math.PI / 2), materials.glass, 'dome-glass');
  glass.position.set(0, baseY, z);
  glass.renderOrder = 1;
  // A soft highlight on the back of the glass, where the follow camera sees it.
  const shine = mesh(
    new THREE.SphereGeometry(radius * 1.01, 10, 6, Math.PI * 0.3, Math.PI * 0.28, Math.PI * 0.12, Math.PI * 0.2),
    materials.shine,
    'dome-shine',
  );
  shine.position.copy(glass.position);
  shine.renderOrder = 2;
  return group('dome', glass, shine);
}

export function buildDomeFrame(materials) {
  const { z, radius, baseY } = COCKPIT;
  const collarHeight = 0.52;
  const collar = mesh(new THREE.CylinderGeometry(radius + 0.01, radius + 0.08, collarHeight, 48, 1, true), materials.hull, 'dome-collar');
  collar.position.set(0, baseY - collarHeight / 2, z);
  const deck = mesh(new THREE.CircleGeometry(radius, 48), materials.trim, 'dome-deck');
  deck.rotation.x = -Math.PI / 2;
  deck.position.set(0, baseY - 0.01, z);

  const ring = mesh(new THREE.TorusGeometry(radius + 0.01, 0.055, 12, 64), materials.metal, 'dome-ring');
  ring.rotation.x = Math.PI / 2;
  ring.position.set(0, baseY, z);

  const across = mesh(new THREE.TorusGeometry(radius + 0.012, 0.028, 8, 36, Math.PI), materials.metal, 'dome-arc');
  across.position.set(0, baseY, z);
  const along = across.clone();
  along.rotation.y = Math.PI / 2;
  return group('dome-frame', collar, deck, ring, across, along);
}

// Today's cap: a tipped half sphere with a half disc peak.
function buildCap(materials, headPosition, baseY, z) {
  const cap = mesh(new THREE.SphereGeometry(0.158, 18, 8, 0, Math.PI * 2, 0, Math.PI / 2), materials.accent);
  cap.position.copy(headPosition);
  // Tipped back so the front rim sits high on the forehead.
  cap.rotation.x = 0.25;
  // Half disc on the -Z side of its center: the peak sticks out forward.
  const brim = mesh(new THREE.CylinderGeometry(0.12, 0.12, 0.02, 16, 1, false, Math.PI / 2, Math.PI), materials.accent);
  brim.position.set(0, baseY + 0.35, z - 0.06);
  brim.rotation.x = 0.12;
  return [cap, brim];
}

// The Christmas season's hat: a red cone bent back by hat.tilt, a white brim at its base and a
// white bobble at its tip. Own materials, sized to stay inside the dome glass.
function buildSantaHat(hat, headPosition) {
  const red = new THREE.MeshStandardMaterial({ color: hat.color, roughness: 0.8 });
  const white = new THREE.MeshStandardMaterial({ color: hat.trim, roughness: 0.9 });
  const radius = 0.158;
  // The hat's axis leans toward +Z (back) from straight up.
  const axis = new THREE.Vector3(0, Math.cos(hat.tilt), Math.sin(hat.tilt));
  const base = new THREE.Vector3(headPosition.x, headPosition.y + 0.04, headPosition.z);
  const cone = mesh(new THREE.ConeGeometry(radius, hat.height, 18), red, 'santa-hat');
  cone.position.copy(base).addScaledVector(axis, hat.height / 2);
  cone.rotation.x = hat.tilt;
  const brim = mesh(new THREE.TorusGeometry(radius, 0.03, 8, 20), white, 'santa-hat-brim');
  brim.position.copy(base);
  brim.rotation.x = Math.PI / 2 + hat.tilt;
  const bobble = mesh(new THREE.SphereGeometry(0.04, 10, 8), white, 'santa-hat-bobble');
  bobble.position.copy(base).addScaledVector(axis, hat.height);
  return [cone, brim, bobble];
}

export function buildPilot(materials, hat = null) {
  const { z, baseY } = COCKPIT;
  const shoulders = mesh(new THREE.SphereGeometry(0.2, 18, 10), materials.trim);
  shoulders.scale.set(1.3, 0.62, 0.9);
  shoulders.position.set(0, baseY + 0.08, z + 0.05);
  const head = mesh(new THREE.SphereGeometry(0.15, 18, 12), materials.face);
  head.position.set(0, baseY + 0.31, z);
  const headwear = hat ? buildSantaHat(hat, head.position) : buildCap(materials, head.position, baseY, z);
  const eyes = [-1, 1].map((side) => {
    const eye = mesh(new THREE.SphereGeometry(0.024, 8, 6), materials.trim);
    eye.position.set(side * 0.055, baseY + 0.32, z - 0.14);
    return eye;
  });
  return group('pilot', shoulders, head, ...headwear, ...eyes);
}

export function buildPortholes(materials) {
  const ring = new THREE.TorusGeometry(0.2, 0.045, 10, 28);
  const disc = new THREE.CircleGeometry(0.19, 28);
  const portholes = group('portholes');
  for (const side of [-1, 1]) {
    for (const z of [-1.02, -0.42]) {
      const { point, normal } = hullSurface(z, 0.1, side);
      const porthole = group('porthole', mesh(ring, materials.metal), mesh(disc, materials.porthole));
      porthole.children[1].position.z = 0.006;
      porthole.position.copy(point).addScaledVector(normal, 0.012);
      porthole.quaternion.setFromUnitVectors(FORWARD_Z, normal);
      portholes.add(porthole);
    }
  }
  return portholes;
}

const BEAM_VERTEX = /* glsl */ `
varying vec2 vUv;
varying vec3 vNormalView;
varying vec3 vViewDir;
void main() {
  vUv = uv;
  vec4 mvPosition = modelViewMatrix * vec4(position, 1.0);
  vNormalView = normalize(normalMatrix * normal);
  vViewDir = normalize(-mvPosition.xyz);
  gl_Position = projectionMatrix * mvPosition;
}
`;

// Brightest at the lamp, fading along the beam and toward its silhouette edges.
const BEAM_FRAGMENT = /* glsl */ `
uniform vec3 uColor;
uniform float uOpacity;
varying vec2 vUv;
varying vec3 vNormalView;
varying vec3 vViewDir;
void main() {
  float along = 1.0 - vUv.y;
  float facing = abs(dot(normalize(vNormalView), normalize(vViewDir)));
  float alpha = uOpacity * pow(1.0 - along, 1.6) * facing * facing;
  gl_FragColor = vec4(uColor, alpha);
  #include <tonemapping_fragment>
  #include <colorspace_fragment>
}
`;

export function beamMaterial(color, opacity) {
  return new THREE.ShaderMaterial({
    transparent: true,
    depthWrite: false,
    side: THREE.DoubleSide,
    blending: THREE.AdditiveBlending,
    fog: false,
    uniforms: {
      uColor: { value: new THREE.Color(color) },
      uOpacity: { value: opacity },
    },
    vertexShader: BEAM_VERTEX,
    fragmentShader: BEAM_FRAGMENT,
  });
}

export function beamGeometry(length, nearRadius, farRadius) {
  const geometry = new THREE.CylinderGeometry(nearRadius, farRadius, length, 24, 1, true);
  // Narrow end (uv.y 1) at the lamp, wide end along +Z.
  geometry.rotateX(-Math.PI / 2);
  geometry.translate(0, 0, length / 2);
  return geometry;
}

export function buildHeadlights(materials, glowTexture, colors) {
  const housing = new THREE.CylinderGeometry(0.15, 0.18, 0.26, 24);
  housing.rotateX(Math.PI / 2);
  const lens = new THREE.SphereGeometry(0.125, 16, 10);
  lens.scale(1, 1, 0.45);
  const beam = beamGeometry(5, 0.12, 1.1);
  const glowMaterial = new THREE.SpriteMaterial({
    map: glowTexture,
    color: colors.lamp,
    transparent: true,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
  });

  const headlights = group('headlights');
  for (const side of [-1, 1]) {
    const { point, normal } = hullSurface(-1.55, -0.3, side);
    // Mostly forward, splayed a little outward and down.
    const aim = new THREE.Vector3(side * 0.18, -0.06, -1).normalize();
    const lamp = group(side < 0 ? 'headlight-left' : 'headlight-right');
    lamp.add(mesh(housing, materials.metal));
    const lensMesh = mesh(lens, materials.lens);
    lensMesh.position.z = -0.13;
    const glow = new THREE.Sprite(glowMaterial);
    glow.position.z = -0.2;
    glow.scale.setScalar(0.7);
    const cone = mesh(beam, materials.beam, 'headlight-beam');
    cone.rotation.y = Math.PI;
    cone.position.z = -0.15;
    lamp.add(lensMesh, glow, cone);
    lamp.position.copy(point).addScaledVector(normal, 0.02);
    // The lamp is built facing -Z; turn -Z onto the aim.
    lamp.quaternion.setFromUnitVectors(new THREE.Vector3(0, 0, -1), aim);
    headlights.add(lamp);
  }
  return headlights;
}

// Propeller plane and the shroud around it, just behind the tail cap.
export const PROPELLER = { z: 2.02, bladeReach: 0.52, shroudRadius: 0.62 };

export function buildPropeller(materials) {
  const propeller = group('propeller');
  propeller.position.set(0, 0, PROPELLER.z);
  const shaft = mesh(new THREE.CylinderGeometry(0.05, 0.05, 0.3, 10), materials.metal);
  shaft.rotation.x = Math.PI / 2;
  shaft.position.z = -0.14;
  const hub = mesh(new THREE.SphereGeometry(0.13, 16, 10), materials.metal);
  hub.scale.set(1, 1, 1.25);
  const spinnerGeometry = new THREE.ConeGeometry(0.105, 0.24, 16);
  spinnerGeometry.rotateX(Math.PI / 2);
  const spinner = mesh(spinnerGeometry, materials.accent);
  spinner.position.z = 0.16;
  propeller.add(shaft, hub, spinner);

  const bladeGeometry = new THREE.SphereGeometry(1, 16, 8);
  const bladeLength = PROPELLER.bladeReach - 0.1;
  for (let i = 0; i < 4; i += 1) {
    const arm = new THREE.Group();
    arm.rotation.z = (i * Math.PI) / 2 + Math.PI / 4;
    const blade = mesh(bladeGeometry, materials.metal, 'propeller-blade');
    blade.scale.set(0.12, bladeLength / 2, 0.025);
    blade.position.y = 0.1 + bladeLength / 2;
    blade.rotation.y = 0.6;
    arm.add(blade);
    propeller.add(arm);
  }
  return propeller;
}

export function buildPropellerCage(materials) {
  const { z, shroudRadius } = PROPELLER;
  const shroud = mesh(new THREE.TorusGeometry(shroudRadius, 0.048, 12, 56), materials.trim, 'propeller-shroud');
  shroud.scale.z = 3.2;
  shroud.position.z = z;
  const cage = group('propeller-cage', shroud);
  for (let i = 0; i < 4; i += 1) {
    const angle = (i * Math.PI) / 2 + Math.PI / 4;
    const dir = new THREE.Vector3(Math.cos(angle), Math.sin(angle), 0);
    const from = dir.clone().multiplyScalar(0.3).setZ(1.45);
    const to = dir.clone().multiplyScalar(shroudRadius - 0.01).setZ(z - 0.06);
    cage.add(rod(from, to, 0.03, materials.metal));
  }
  return cage;
}

const FIN_EXTRUDE = { depth: 0.05, bevelEnabled: true, bevelThickness: 0.025, bevelSize: 0.025, bevelSegments: 2, curveSegments: 10 };

// Top view of the right stabilizer: x outward, y along the hull (toward the tail).
function finShape(side) {
  const shape = new THREE.Shape();
  shape.moveTo(side * 0.3, 0.8);
  shape.lineTo(side * 1.28, 1.24);
  shape.quadraticCurveTo(side * 1.64, 1.38, side * 1.5, 1.57);
  shape.lineTo(side * 0.3, 1.68);
  shape.closePath();
  return shape;
}

export function buildFins(materials) {
  const fins = group('fins');
  for (const side of [-1, 1]) {
    const geometry = new THREE.ExtrudeGeometry(finShape(side), FIN_EXTRUDE);
    // Shape plane XY becomes the horizontal XZ plane; center the thickness on y 0.
    geometry.rotateX(Math.PI / 2);
    geometry.translate(0, FIN_EXTRUDE.depth / 2, 0);
    fins.add(mesh(geometry, materials.hull, side < 0 ? 'fin-left' : 'fin-right'));
  }
  return fins;
}

export function buildRudder(materials) {
  // Side view: x along the hull (toward the tail), y up.
  const shape = new THREE.Shape();
  shape.moveTo(0.72, 0.5);
  shape.lineTo(1.22, 1.3);
  shape.quadraticCurveTo(1.34, 1.46, 1.52, 1.4);
  shape.lineTo(1.74, 0.2);
  shape.closePath();
  const geometry = new THREE.ExtrudeGeometry(shape, FIN_EXTRUDE);
  // Shape plane XY becomes the vertical YZ plane; center the thickness on x 0.
  geometry.rotateY(-Math.PI / 2);
  geometry.translate(FIN_EXTRUDE.depth / 2, 0, 0);
  return mesh(geometry, materials.hull, 'rudder');
}

export function buildSkids(materials) {
  const skids = group('skids');
  // Raised 0.1 above the hull's natural line (controller ruling R14) so the
  // runners stop dipping into the sand on slopes and nose-down dives.
  const y = -0.96;
  for (const side of [-1, 1]) {
    const x = side * 0.62;
    const curve = new THREE.CatmullRomCurve3(
      [
        new THREE.Vector3(x, y, 0.95),
        new THREE.Vector3(x, y, -0.8),
        new THREE.Vector3(x, y + 0.08, -1.35),
        new THREE.Vector3(x, y + 0.28, -1.6),
      ],
      false,
      'centripetal',
    );
    const runner = mesh(new THREE.TubeGeometry(curve, 40, 0.05, 8, false), materials.metal, 'skid-runner');
    const capGeometry = new THREE.SphereGeometry(0.05, 8, 6);
    const back = mesh(capGeometry, materials.metal);
    back.position.copy(curve.getPoint(0));
    const front = mesh(capGeometry, materials.metal);
    front.position.copy(curve.getPoint(1));
    skids.add(runner, back, front);
    for (const z of [-0.65, 0.6]) {
      skids.add(rod(new THREE.Vector3(side * 0.5, -0.7, z), new THREE.Vector3(x, y, z), 0.035, materials.metal));
    }
  }
  return skids;
}

export function buildMast(materials, glowTexture, colors) {
  const mast = group('mast');
  const z = 0.45;
  mast.position.set(0, hullRadius(z) - 0.03, z);
  mast.rotation.x = 0.18;
  const base = mesh(new THREE.CylinderGeometry(0.065, 0.09, 0.12, 14), materials.metal);
  base.position.y = 0.05;
  const pole = mesh(new THREE.CylinderGeometry(0.02, 0.024, 0.62, 8), materials.metal);
  pole.position.y = 0.4;
  const tip = mesh(new THREE.SphereGeometry(0.06, 14, 10), materials.beacon, 'mast-tip');
  tip.position.y = 0.73;
  const glow = new THREE.Sprite(
    new THREE.SpriteMaterial({
      map: glowTexture,
      color: colors.accent,
      transparent: true,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
      opacity: 0,
    }),
  );
  glow.name = 'mast-glow';
  glow.position.y = 0.73;
  glow.scale.setScalar(0.55);
  mast.add(base, pole, tip, glow);
  return mast;
}

// Fallback shown on the sticker until the real GDM logo image loads, or if it
// fails: "GDM" in colors.logo on a transparent canvas, no background fill.
function decalTexture(doc, colors) {
  const canvas = doc.createElement('canvas');
  canvas.width = 256;
  canvas.height = 256;
  const context = canvas.getContext('2d');
  context.fillStyle = cssColor(colors.logo);
  context.font = 'bold 64px Arial, Helvetica, sans-serif';
  context.textAlign = 'center';
  context.textBaseline = 'middle';
  context.fillText('GDM', canvas.width / 2, canvas.height / 2);
  const texture = new THREE.CanvasTexture(canvas);
  texture.colorSpace = THREE.SRGBColorSpace;
  return texture;
}

// Recolors a loaded logo image to one flat color: draws the image, keeps its
// alpha through 'source-in' compositing, then fills with colorHex, so every
// visible pixel becomes that one color and the transparent background stays
// transparent. Used once the real GDM logo image has loaded (sub-model.js).
export function recolorLogo(doc, image, colorHex) {
  const canvas = doc.createElement('canvas');
  canvas.width = image.width;
  canvas.height = image.height;
  const context = canvas.getContext('2d');
  context.drawImage(image, 0, 0, canvas.width, canvas.height);
  context.globalCompositeOperation = 'source-in';
  context.fillStyle = cssColor(colorHex);
  context.fillRect(0, 0, canvas.width, canvas.height);
  const texture = new THREE.CanvasTexture(canvas);
  texture.colorSpace = THREE.SRGBColorSpace;
  return texture;
}

// Both the sticker and the hull stripe read the flank's angle from this one
// constant so they cannot drift apart. The stripe sits further down (see
// HULL_STRIPE) so it never crosses the sticker.
const HULL_MARKING_ANGLE = -0.45;

// Badge position on the hull's flank, aft of the widest point: clear of the
// portholes (z < 0), the hull bands (z near -1.42, 0.02 and 1.6), the side
// fins and skid struts (both near the equator or the bottom, angle 0 and
// about -1). size is the sticker's physical span, a little under the 1.0
// unit that would just fit the badge look, so it clears the fins and the
// skid struts too; offset lifts it a little off the hull so it never fights
// the hull's own surface for depth (z-fighting).
export const DECAL = { z: 0.55, angle: HULL_MARKING_ANGLE, size: 0.75, offset: 0.01, samples: 12 };

// One curved patch per side, sampled from the hull surface, so the sticker
// follows the curve instead of floating on a flat plane. The patch spans
// size (z, "across") by size worth of arc (angle, "up"): the angle span is
// the physical height (size) divided by hullRadius at the sticker's center,
// so the logo is not stretched. UVs read left to right from outside: on the
// right side (+X) u runs from the tail to the nose; on the left side, the
// opposite; v runs upward on both (see hullSurface for the angle convention).
function stickerGeometry(side) {
  const { z, angle, size, offset, samples } = DECAL;
  const angleSpan = size / hullRadius(z);
  const zMin = z - size / 2;
  const zMax = z + size / 2;
  const angleMin = angle - angleSpan / 2;
  const angleMax = angle + angleSpan / 2;
  const stride = samples + 1;
  const position = [];
  const uv = [];
  for (let iz = 0; iz <= samples; iz += 1) {
    const tz = iz / samples;
    const pz = zMin + (zMax - zMin) * tz;
    const u = side < 0 ? tz : 1 - tz;
    for (let ia = 0; ia <= samples; ia += 1) {
      const ta = ia / samples;
      const pa = angleMin + (angleMax - angleMin) * ta;
      const { point, normal } = hullSurface(pz, pa, side);
      point.addScaledVector(normal, offset);
      position.push(point.x, point.y, point.z);
      uv.push(u, ta);
    }
  }
  // Two triangles per grid cell; the left side's winding is reversed from the
  // right side's because mirroring the x axis (side) also flips the surface's
  // handedness, so this keeps both patches facing outward.
  const index = [];
  for (let iz = 0; iz < samples; iz += 1) {
    for (let ia = 0; ia < samples; ia += 1) {
      const a = iz * stride + ia;
      const b = a + 1;
      const c = a + stride;
      const d = c + 1;
      if (side > 0) index.push(a, b, c, b, d, c);
      else index.push(a, c, b, b, c, d);
    }
  }
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute('position', new THREE.Float32BufferAttribute(position, 3));
  geometry.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
  geometry.setIndex(index);
  geometry.computeVertexNormals();
  return geometry;
}

// The GDM logo as a one-color sticker lying flush on the hull, one patch per
// side sharing one material (see materials.logo, createSubMaterials). Starts
// showing the fallback "GDM" canvas text and swaps to the real logo, recolored
// to one flat color, once it loads (sub-model.js).
export function buildDecal(doc, colors, materials) {
  const decal = group('decal');
  materials.logo.map = decalTexture(doc, colors);
  for (const side of [-1, 1]) {
    decal.add(mesh(stickerGeometry(side), materials.logo, side < 0 ? 'decal-logo-left' : 'decal-logo-right'));
  }
  return decal;
}

// The player's team tile as a sticker in the GDM sticker's place (Plan 4 spec 4.9): both flanks in
// one merged mesh, so it costs one draw call, with its own material (the map is set once the tile
// image is drawn, sub-model.js). The logo material's finish, transparent so the tile's rounded
// corners stay clear.
export function buildTeamSticker(finish) {
  const material = new THREE.MeshStandardMaterial({
    transparent: true,
    depthWrite: false,
    polygonOffset: true,
    polygonOffsetFactor: -2,
    roughness: finish.logo.roughness,
    metalness: finish.logo.metalness,
  });
  const sticker = new THREE.Mesh(mergeGeometries([stickerGeometry(-1), stickerGeometry(1)]), material);
  sticker.name = 'team-sticker';
  sticker.visible = false;
  return sticker;
}

// A thin band along each side of the hull, below the sticker, running from
// the nose (stripeFrom) to the tail (stripeTo). Built as a tube along each
// side's own curve, like the skid runners, with a vertex color gradient baked
// in by z so one shared material can paint both sides.
export const HULL_STRIPE = { angle: HULL_MARKING_ANGLE - 0.4, zStart: -1.55, zEnd: 1.55, radius: 0.05, samples: 8 };

function stripeCurve(side) {
  const { angle, zStart, zEnd, samples } = HULL_STRIPE;
  const points = [];
  for (let i = 0; i <= samples; i += 1) {
    const z = zStart + ((zEnd - zStart) * i) / samples;
    const { point, normal } = hullSurface(z, angle, side);
    points.push(point.clone().addScaledVector(normal, 0.01));
  }
  return new THREE.CatmullRomCurve3(points, false, 'centripetal');
}

export function buildHullStripe(colors, materials) {
  const stripe = group('hull-stripe');
  const { zStart, zEnd, radius, samples } = HULL_STRIPE;
  const from = new THREE.Color(colors.stripeFrom);
  const to = new THREE.Color(colors.stripeTo);
  for (const side of [-1, 1]) {
    const geometry = new THREE.TubeGeometry(stripeCurve(side), samples * 4, radius, 8, false);
    const position = geometry.attributes.position;
    const color = new Float32Array(position.count * 3);
    for (let i = 0; i < position.count; i += 1) {
      const t = Math.min(1, Math.max(0, (position.getZ(i) - zStart) / (zEnd - zStart)));
      const rgb = from.clone().lerp(to, t);
      color.set([rgb.r, rgb.g, rgb.b], i * 3);
    }
    geometry.setAttribute('color', new THREE.BufferAttribute(color, 3));
    stripe.add(mesh(geometry, materials.stripe, side < 0 ? 'hull-stripe-left' : 'hull-stripe-right'));
  }
  return stripe;
}
