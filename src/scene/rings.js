import * as THREE from 'three';

// The ring trails (Plan 4b spec 4.2): one InstancedMesh torus for all 30 rings (src/game/rings.js
// lays them out), so the trails cost 1 draw call. A ring is Sun Orange core light with
// look.model.bands stripes of Sun Orange bright around its tube and a faint glow; it faces along
// its trail and turns slowly about its own axis (look.spinPerSec turns a second), so the stripes
// show the spin. A passed ring shrinks to nothing over look.shrinkSec and stays hidden for the run
// (its instance scale; no second mesh). update(time) takes the tank's time, so the spin and the
// shrink freeze with the tank. Soft: no collider.

// The torus, its stripes baked into the vertex colors per face (not shared vertices), so each
// stripe ends in a clean edge.
export function ringGeometry(model) {
  const geometry = new THREE.TorusGeometry(model.radius, model.tube, model.radialSegments, model.tubularSegments).toNonIndexed();
  const position = geometry.attributes.position;
  const base = new THREE.Color(model.color);
  const stripe = new THREE.Color(model.stripe);
  const colors = new Float32Array(position.count * 3);
  for (let face = 0; face < position.count; face += 3) {
    let x = 0;
    let y = 0;
    for (let k = 0; k < 3; k += 1) {
      x += position.getX(face + k);
      y += position.getY(face + k);
    }
    // How far around the ring this face sits, 0 to 1, then alternate base and stripe.
    const around = (Math.atan2(y, x) / (2 * Math.PI) + 1) % 1;
    const color = Math.floor(around * model.bands * 2) % 2 === 0 ? base : stripe;
    for (let k = 0; k < 3; k += 1) color.toArray(colors, (face + k) * 3);
  }
  geometry.setAttribute('color', new THREE.Float32BufferAttribute(colors, 3));
  return geometry;
}

export function createRingModels(rings, look) {
  const { model } = look;
  const material = new THREE.MeshStandardMaterial({
    vertexColors: true,
    emissive: model.emissive,
    emissiveIntensity: model.emissiveIntensity,
    roughness: model.roughness,
    metalness: model.metalness,
  });
  const mesh = new THREE.InstancedMesh(ringGeometry(model), material, rings.length);
  mesh.name = 'rings';
  // The instances spread over the whole tank; the geometry's own bounds sit at the origin.
  mesh.frustumCulled = false;

  const passedAt = new Map();
  const matrix = new THREE.Matrix4();
  const facing = new THREE.Quaternion();
  const turn = new THREE.Quaternion();
  const up = new THREE.Vector3(0, 1, 0);
  const axis = new THREE.Vector3(0, 0, 1);
  const place = new THREE.Vector3();
  const size = new THREE.Vector3();

  function update(time) {
    turn.setFromAxisAngle(axis, time * look.spinPerSec * 2 * Math.PI);
    rings.forEach((ring, i) => {
      const since = passedAt.has(ring.id) ? time - passedAt.get(ring.id) : null;
      const scale = since === null ? 1 : Math.max(0, 1 - since / look.shrinkSec);
      // The torus's axis is its local Z; turned by the ring's yaw it lies along the trail.
      facing.setFromAxisAngle(up, ring.yaw).multiply(turn);
      place.set(ring.position.x, ring.position.y, ring.position.z);
      size.setScalar(scale);
      mesh.setMatrixAt(i, matrix.compose(place, facing, size));
    });
    mesh.instanceMatrix.needsUpdate = true;
  }
  update(0);

  return {
    mesh,
    update,
    // The ring the run just passed, at the tank's time: it shrinks from there.
    markPassed(id, time) {
      passedAt.set(id, time);
    },
    // A new run: every ring back.
    reset() {
      passedAt.clear();
    },
  };
}
