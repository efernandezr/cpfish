import * as THREE from 'three';
import { makeRadialTexture } from './textures.js';

// The Golden Eggs (Plan 2b): one InstancedMesh of a gold egg (a stretched sphere, metallic, its
// glow pulsing softly) and one gold sprite halo per egg. An egg found by the player vanishes with a
// short sparkle: its halo swells to sparkleScale and fades over sparkleSec of the tank's time, then
// hides. 1 + eggs.length draw calls. Every egg turns and bobs a little so it catches the eye.
export function createEggModels(eggs, look, { doc = document } = {}) {
  const group = new THREE.Group();
  group.name = 'golden-eggs';
  const geometry = new THREE.SphereGeometry(look.radius, 20, 14);
  geometry.scale(1, look.stretch, 1);
  const material = new THREE.MeshStandardMaterial({
    color: look.color,
    emissive: look.emissive,
    emissiveIntensity: look.emissiveBase,
    metalness: look.metalness,
    roughness: look.roughness,
  });
  const mesh = new THREE.InstancedMesh(geometry, material, eggs.length);
  mesh.name = 'golden-eggs-shells';
  group.add(mesh);

  const halo = makeRadialTexture(doc, look.haloInnerColor, look.haloOuterColor);
  const items = eggs.map((egg) => {
    const glow = new THREE.Sprite(
      new THREE.SpriteMaterial({ map: halo, color: look.haloColor, blending: THREE.AdditiveBlending, depthWrite: false, transparent: true, opacity: look.haloOpacity }),
    );
    glow.name = `golden-egg-${egg.id}-glow`;
    glow.position.set(egg.position.x, egg.position.y, egg.position.z);
    glow.scale.setScalar(look.haloScale);
    group.add(glow);
    return { id: egg.id, position: egg.position, glow, found: false, sparkle: 0 };
  });

  const matrix = new THREE.Matrix4();
  const rotation = new THREE.Quaternion();
  const up = new THREE.Vector3(0, 1, 0);
  const one = new THREE.Vector3(1, 1, 1);
  const none = new THREE.Vector3(0, 0, 0);
  const place = new THREE.Vector3();

  function update(time, dt = 0) {
    material.emissiveIntensity = look.emissiveBase + Math.sin(time * look.pulseSpeed) * look.emissiveRange;
    items.forEach((item, i) => {
      const bob = Math.sin(time * look.bobSpeed + i) * look.bobHeight;
      place.set(item.position.x, item.position.y + bob, item.position.z);
      rotation.setFromAxisAngle(up, time * look.spinSpeed + i);
      mesh.setMatrixAt(i, matrix.compose(place, rotation, item.found ? none : one));
      if (!item.found) {
        item.glow.position.copy(place);
        return;
      }
      if (!item.glow.visible) return;
      item.sparkle = Math.min(item.sparkle + dt / look.sparkleSec, 1);
      item.glow.scale.setScalar(look.haloScale * (1 + (look.sparkleScale - 1) * item.sparkle));
      item.glow.material.opacity = look.haloOpacity * (1 - item.sparkle);
      if (item.sparkle >= 1) item.glow.visible = false;
    });
    mesh.instanceMatrix.needsUpdate = true;
  }

  update(0);

  return {
    group,
    update,
    markFound(id) {
      const item = items.find((entry) => entry.id === id);
      if (!item || item.found) return;
      item.found = true;
      item.sparkle = 0;
    },
    isFound: (id) => items.find((entry) => entry.id === id)?.found ?? false,
    reset() {
      for (const item of items) {
        item.found = false;
        item.sparkle = 0;
        item.glow.visible = true;
        item.glow.scale.setScalar(look.haloScale);
        item.glow.material.opacity = look.haloOpacity;
      }
      update(0);
    },
  };
}
