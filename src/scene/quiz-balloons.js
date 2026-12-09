import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';

// The quiz balloons (Plan 4d spec 4, Enrique's reference image): four glossy red party balloons
// high in the tank's corners, each with a yellow question mark painted into its texture and turned
// to face the tank's center, a knot under it, a thin curved string down to the sand, and a few
// small bubbles rising past it on a loop. Three draw calls: one InstancedMesh for the balloons
// with their knots, one LineSegments for the four strings, one InstancedMesh for the bubbles.
// Everything bobs on the tank's time, so it holds still whenever the tank does. Soft: no collider.
//
// States, set by the game from src/game/quiz.js (balloonState): 'live' (red, the mark, bubbles),
// 'empty' (deflates over deflateSec to a grey wrinkled husk of huskRadius, the mark gone, the
// bubbles stopped) and 'closed' (a bonus dive: the red dims to closedDim). The husk is drawn by the
// same mesh: an instanced attribute aHusk (0 to 1) mixes the husk grey over the texture and
// wrinkles the sphere in the shader, so no draw call is added.
export function createQuizBalloons(balloons, look, { doc = document } = {}) {
  const group = new THREE.Group();
  group.name = 'quiz-balloons';
  const count = balloons.length;

  // The balloon and its knot in one geometry. The knot's uvs point at the texture's plain red corner.
  const sphere = new THREE.SphereGeometry(look.radius, 28, 18);
  sphere.scale(1, look.stretch, 1);
  const knot = new THREE.SphereGeometry(look.knotRadius, 10, 6);
  knot.scale(1, 0.8, 1);
  knot.translate(0, -look.radius * look.stretch - look.knotRadius * 0.5, 0);
  const knotUv = knot.attributes.uv;
  for (let i = 0; i < knotUv.count; i += 1) knotUv.setXY(i, 0.02, 0.02);
  const geometry = mergeGeometries([sphere, knot], false);
  const husk = new Float32Array(count);
  geometry.setAttribute('aHusk', new THREE.InstancedBufferAttribute(husk, 1));

  const material = new THREE.MeshStandardMaterial({ map: markTexture(doc, look), roughness: look.roughness, metalness: look.metalness });
  const huskColor = new THREE.Color(look.huskColor);
  material.onBeforeCompile = (shader) => {
    shader.uniforms.uHuskColor = { value: huskColor };
    shader.vertexShader = `attribute float aHusk;\nvarying float vHusk;\n${shader.vertexShader}`.replace(
      '#include <begin_vertex>',
      `#include <begin_vertex>
      vHusk = aHusk;
      // The husk wrinkles: a few crossed waves pushed along the normal, only as the balloon empties.
      transformed += normal * aHusk * 0.12 * sin(position.x * 23.0) * sin(position.y * 19.0 + position.z * 17.0);`,
    );
    shader.fragmentShader = `uniform vec3 uHuskColor;\nvarying float vHusk;\n${shader.fragmentShader}`.replace(
      '#include <map_fragment>',
      `#include <map_fragment>
      diffuseColor.rgb = mix(diffuseColor.rgb, uHuskColor, vHusk);`,
    );
  };
  material.customProgramCacheKey = () => 'quiz-balloon-husk';

  const mesh = new THREE.InstancedMesh(geometry, material, count);
  mesh.name = 'quiz-balloons-bodies';
  group.add(mesh);

  // The strings: stringSegments straight pieces along a curve from the knot down to the sand, bowed
  // sideways toward the tank's center by stringSway, as if the water pushed them.
  const segments = look.stringSegments;
  const stringPositions = new Float32Array(count * segments * 2 * 3);
  const stringGeometry = new THREE.BufferGeometry();
  stringGeometry.setAttribute('position', new THREE.BufferAttribute(stringPositions, 3));
  const strings = new THREE.LineSegments(stringGeometry, new THREE.LineBasicMaterial({ color: look.stringColor, transparent: true, opacity: look.stringOpacity }));
  strings.name = 'quiz-balloon-strings';
  strings.frustumCulled = false;
  group.add(strings);

  // The bubbles: `bubbles` per balloon, rising bubbleRise units over bubbleSec, each with its phase.
  const bubbles = new THREE.InstancedMesh(
    new THREE.SphereGeometry(look.bubbleRadius, 8, 6),
    new THREE.MeshBasicMaterial({ color: 0xffffff, transparent: true, opacity: look.bubbleOpacity, depthWrite: false }),
    count * look.bubbles,
  );
  bubbles.name = 'quiz-balloon-bubbles';
  group.add(bubbles);

  // Per balloon: its yaw (the mark, on local +X, toward the tank's center), its state and how far it
  // has deflated (0 inflated, 1 the husk).
  const items = balloons.map((balloon, index) => {
    const { x, z } = balloon.position;
    const length = Math.hypot(x, z) || 1;
    return { id: balloon.id, index, position: balloon.position, yaw: Math.atan2(z / length, -x / length), state: 'live', deflate: 0 };
  });

  const matrix = new THREE.Matrix4();
  const rotation = new THREE.Quaternion();
  const up = new THREE.Vector3(0, 1, 0);
  const scale = new THREE.Vector3();
  const place = new THREE.Vector3();
  const white = new THREE.Color(0xffffff);
  const dim = new THREE.Color(look.closedDim, look.closedDim, look.closedDim);
  const huskScale = look.huskRadius / look.radius;
  const top = look.radius * look.stretch;
  const knotBottom = top + look.knotRadius * 1.3;

  function stringSegment(item, bob) {
    const { x, z } = item.position;
    const length = Math.hypot(x, z) || 1;
    const toCenter = { x: -x / length, z: -z / length };
    const y0 = item.position.y + bob - knotBottom * (1 - item.deflate * (1 - huskScale));
    const base = item.index * segments * 2 * 3;
    const point = (t) => {
      // A quadratic curve: the ends fixed, the middle pushed toward the center.
      const bulge = 4 * t * (1 - t) * look.stringSway;
      return [x + toCenter.x * bulge, y0 * (1 - t), z + toCenter.z * bulge];
    };
    for (let s = 0; s < segments; s += 1) {
      const a = point(s / segments);
      const b = point((s + 1) / segments);
      stringPositions.set([...a, ...b], base + s * 6);
    }
  }

  function update(time, dt = 0) {
    items.forEach((item, i) => {
      if (item.state === 'empty' && item.deflate < 1) item.deflate = Math.min(1, item.deflate + dt / look.deflateSec);
      const bob = Math.sin(time * look.bobSpeed + i * 1.7) * look.bob;
      const size = 1 - (1 - huskScale) * item.deflate;
      place.set(item.position.x, item.position.y + bob, item.position.z);
      rotation.setFromAxisAngle(up, item.yaw);
      mesh.setMatrixAt(i, matrix.compose(place, rotation, scale.setScalar(size)));
      mesh.setColorAt(i, item.state === 'closed' ? dim : white);
      husk[i] = item.deflate;
      stringSegment(item, bob);
      for (let j = 0; j < look.bubbles; j += 1) {
        const phase = j / look.bubbles + i * 0.37;
        const t = (time / look.bubbleSec + phase) % 1;
        const alive = (1 - item.deflate) * (0.6 + 0.4 * t);
        place.set(item.position.x + Math.sin(time * 1.3 + j * 2.1 + i) * 0.3, item.position.y + bob - top - 1 + t * look.bubbleRise, item.position.z + Math.cos(time * 1.1 + j * 1.7 + i) * 0.3);
        bubbles.setMatrixAt(i * look.bubbles + j, matrix.compose(place, rotation.identity(), scale.setScalar(alive)));
      }
    });
    mesh.instanceMatrix.needsUpdate = true;
    mesh.instanceColor.needsUpdate = true;
    geometry.attributes.aHusk.needsUpdate = true;
    stringGeometry.attributes.position.needsUpdate = true;
    bubbles.instanceMatrix.needsUpdate = true;
  }

  update(0);

  return {
    group,
    update,
    // state: 'live', 'empty' or 'closed' (src/game/quiz.js, balloonState). An empty balloon starts
    // deflating on the next update; a balloon set live again inflates at once.
    setState(id, state) {
      const item = items.find((entry) => entry.id === id);
      if (!item || item.state === state) return;
      item.state = state;
      if (state !== 'empty') item.deflate = 0;
    },
    stateOf: (id) => items.find((entry) => entry.id === id)?.state ?? null,
    reset() {
      for (const item of items) {
        item.state = 'live';
        item.deflate = 0;
      }
      update(0);
    },
  };
}

// The balloon's skin: the red all over, the question mark in the mark color at the texture's
// middle, which the sphere wraps onto its local +X side at the equator.
function markTexture(doc, look) {
  const canvas = doc.createElement('canvas');
  canvas.width = 512;
  canvas.height = 256;
  const context = canvas.getContext('2d');
  context.fillStyle = `#${look.color.toString(16).padStart(6, '0')}`;
  context.fillRect(0, 0, canvas.width, canvas.height);
  context.fillStyle = `#${look.markColor.toString(16).padStart(6, '0')}`;
  context.font = 'bold 190px Arial, Helvetica, sans-serif';
  context.textAlign = 'center';
  context.textBaseline = 'middle';
  context.fillText('?', canvas.width / 2, canvas.height / 2 + 8);
  const texture = new THREE.CanvasTexture(canvas);
  texture.colorSpace = THREE.SRGBColorSpace;
  texture.anisotropy = 4;
  return texture;
}
