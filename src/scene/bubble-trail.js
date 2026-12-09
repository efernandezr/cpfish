import * as THREE from 'three';

// Bubbles left behind by the propeller, in world space: a fixed pool drawn as
// one InstancedMesh. Live bubbles are packed into the first mesh.count slots
// each frame, so dead ones cost nothing; mesh.userData.alive holds the count.
export function createBubbleTrail(trail, { maxSpeed, color }) {
  const geometry = new THREE.SphereGeometry(1, 10, 8);
  const fade = new THREE.InstancedBufferAttribute(new Float32Array(trail.max), 1);
  fade.setUsage(THREE.DynamicDrawUsage);
  geometry.setAttribute('aFade', fade);

  // A touch of self-glow keeps pale bubbles visible against the bright sand.
  const material = new THREE.MeshStandardMaterial({
    color,
    emissive: color,
    emissiveIntensity: trail.material.glow,
    roughness: trail.material.roughness,
    transparent: true,
    opacity: trail.material.opacity,
    depthWrite: false,
  });
  // Per-bubble fade: one float per instance multiplies the material's alpha.
  material.onBeforeCompile = (shader) => {
    shader.vertexShader = `attribute float aFade;\nvarying float vFade;\n${shader.vertexShader}`.replace(
      '#include <begin_vertex>',
      '#include <begin_vertex>\nvFade = aFade;',
    );
    shader.fragmentShader = `varying float vFade;\n${shader.fragmentShader}`.replace(
      '#include <color_fragment>',
      '#include <color_fragment>\ndiffuseColor.a *= vFade;',
    );
  };

  const mesh = new THREE.InstancedMesh(geometry, material, trail.max);
  mesh.name = 'bubble-trail';
  mesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
  // Bubbles spread along the sub's path; the bounding sphere would go stale.
  mesh.frustumCulled = false;
  mesh.count = 0;
  mesh.userData.alive = 0;

  const pool = Array.from({ length: trail.max }, () => ({
    alive: false,
    age: 0,
    x: 0,
    y: 0,
    z: 0,
    size: 0,
    phase: 0,
  }));
  let next = 0;
  let pending = 0;
  const matrix = new THREE.Matrix4();

  // The pool is a ring: every bubble lives equally long, so the next slot is
  // always the oldest one, and a full pool recycles it.
  function emit(at) {
    const bubble = pool[next];
    next = (next + 1) % pool.length;
    bubble.alive = true;
    bubble.age = 0;
    bubble.x = at.x + (Math.random() - 0.5) * trail.spread;
    bubble.y = at.y + (Math.random() - 0.5) * trail.spread;
    bubble.z = at.z + (Math.random() - 0.5) * trail.spread;
    bubble.size = trail.size * (1 - trail.sizeVariance + Math.random() * 2 * trail.sizeVariance);
    bubble.phase = Math.random() * Math.PI * 2;
  }

  // Ages, moves and packs every live bubble into the first mesh.count instance slots.
  // emitAt and advance let one pool serve emitters that set their own rate (the torpedo trails).
  function advance(dt) {
    let alive = 0;
    for (const bubble of pool) {
      if (!bubble.alive) continue;
      bubble.age += dt;
      if (bubble.age >= trail.lifeSec) {
        bubble.alive = false;
        continue;
      }
      bubble.y += trail.riseSpeed * dt;
      const t = bubble.age / trail.lifeSec;
      const sway = trail.wobble * Math.min(1, t * trail.wobbleRamp);
      const wave = bubble.age * trail.wobbleRate + bubble.phase;
      const size = bubble.size * (1 - t * (1 - trail.endScale));
      matrix.makeScale(size, size, size);
      matrix.setPosition(bubble.x + Math.sin(wave) * sway, bubble.y, bubble.z + Math.cos(wave) * sway);
      mesh.setMatrixAt(alive, matrix);
      fade.setX(alive, 1 - t);
      alive += 1;
    }

    mesh.count = alive;
    mesh.userData.alive = alive;
    mesh.instanceMatrix.needsUpdate = true;
    fade.needsUpdate = true;
  }

  // emitter: world position of the propeller; speed: the sub's horizontal speed.
  function update(dt, emitter, speed) {
    pending += trail.perSecondAtMaxSpeed * Math.min(speed / maxSpeed, 1) * dt;
    while (pending >= 1) {
      pending -= 1;
      emit(emitter);
    }
    advance(dt);
  }

  return { mesh, update, emitAt: emit, advance };
}
