import * as THREE from 'three';
import { floorHeight } from '../game/tank.js';
import { makeRadialTexture } from './textures.js';
import { createBubbleTrail } from './bubble-trail.js';
import {
  createSubMaterials,
  buildHull,
  buildHullBands,
  buildDome,
  buildDomeFrame,
  buildPilot,
  buildPortholes,
  buildHeadlights,
  buildPropeller,
  buildPropellerCage,
  buildFins,
  buildRudder,
  buildSkids,
  buildMast,
  buildHullStripe,
  buildDecal,
  buildTeamSticker,
  recolorLogo,
} from './sub-parts.js';

const defaultLoadTexture = (url) => new THREE.TextureLoader().loadAsync(url);
const defaultLoadImage = (url) =>
  new Promise((resolve, reject) => {
    const image = new Image();
    image.onload = () => resolve(image);
    image.onerror = () => reject(new Error('The team sticker image did not load'));
    image.src = url;
  });

// The sub: parts from sub-parts.js, assembled and animated. Nose points to -Z.
// group follows the physics state exactly; body inside it banks, pitches and bobs.
// trail lives in world space, so game.js adds it to the scene next to group.
export function createSubModel(
  floor,
  subModel,
  { doc = document, maxSpeed, jolt, logoUrl, loadTexture = defaultLoadTexture, loadImage = defaultLoadImage } = {},
) {
  const { colors } = subModel;
  const materials = createSubMaterials(subModel);
  const glow = makeRadialTexture(doc, 'rgba(255,255,255,1)', 'rgba(255,255,255,0)', 64);

  const group = new THREE.Group();
  group.name = 'sub';
  const body = new THREE.Group();
  body.name = 'sub-body';
  group.add(body);
  body.add(
    buildHull(materials),
    buildHullBands(materials),
    buildDomeFrame(materials),
    buildPilot(materials, subModel.hat),
    buildDome(materials),
    buildPortholes(materials),
    buildHeadlights(materials, glow, colors),
    buildPropeller(materials),
    buildPropellerCage(materials),
    buildFins(materials),
    buildRudder(materials),
    buildSkids(materials),
    buildMast(materials, glow, colors),
    buildHullStripe(colors, materials),
  );
  if (subModel.decal?.enabled) body.add(buildDecal(doc, colors, materials));
  const teamSticker = buildTeamSticker(subModel.finish);
  body.add(teamSticker);
  const propeller = body.getObjectByName('propeller');
  const mastTip = body.getObjectByName('mast-tip');
  const mastGlow = body.getObjectByName('mast-glow');
  const decal = body.getObjectByName('decal');

  // Swap the fallback "GDM" text for the real logo once it loads, recolored to
  // one flat color. The two sticker patches share one material, so setting its
  // map here updates both sides. Off for the concept demo: the sticker part
  // does not exist, so no texture is requested (Task 22).
  const logoReady = subModel.decal?.enabled && logoUrl
    ? loadTexture(logoUrl)
        .then((texture) => {
          decal.getObjectByName('decal-logo-right').material.map = recolorLogo(doc, texture.image, colors.logo);
        })
        .catch((error) => {
          console.warn('Could not load the GDM logo, keeping the fallback text.', error);
        })
    : Promise.resolve();

  // Soft blob on the sand instead of a real-time shadow.
  const shadow = new THREE.Mesh(
    new THREE.PlaneGeometry(3.2, 4.4),
    new THREE.MeshBasicMaterial({
      map: makeRadialTexture(doc, 'rgba(0,20,40,0.55)', 'rgba(0,20,40,0)'),
      transparent: true,
      depthWrite: false,
    }),
  );
  shadow.rotation.x = -Math.PI / 2;

  const trail = createBubbleTrail(subModel.trail, { maxSpeed, color: colors.glass });
  const emitter = new THREE.Vector3();

  let bank = 0;
  let pitch = 0;
  let clock = 0;
  let rollJolt = 0;

  // The team sticker's latest request: a slow image never replaces a later tile or a removal.
  let stickerRequest = 0;

  return {
    group,
    shadow,
    trail: trail.mesh,
    logoReady,
    // svg: the team tile as an SVG document (src/ui/team-icons.js, teamTileSvg), or null for no
    // team (no sticker). Drawn on a canvas of subModel.teamSticker.canvasPx; while it shows, the
    // GDM sticker (when enabled) hides. Resolves once the sticker shows or hides.
    setTeamSticker(svg) {
      stickerRequest += 1;
      const mine = stickerRequest;
      if (!svg) {
        teamSticker.visible = false;
        if (decal) decal.visible = true;
        return Promise.resolve();
      }
      return loadImage(`data:image/svg+xml;charset=utf-8,${encodeURIComponent(svg)}`)
        .then((image) => {
          if (mine !== stickerRequest) return;
          const size = subModel.teamSticker.canvasPx;
          const canvas = doc.createElement('canvas');
          canvas.width = size;
          canvas.height = size;
          canvas.getContext('2d').drawImage(image, 0, 0, size, size);
          const texture = new THREE.CanvasTexture(canvas);
          texture.colorSpace = THREE.SRGBColorSpace;
          teamSticker.material.map?.dispose();
          teamSticker.material.map = texture;
          teamSticker.material.needsUpdate = true;
          teamSticker.visible = true;
          if (decal) decal.visible = false;
        })
        .catch((error) => {
          // A stale failure (a newer request has since taken over) changes nothing; the current
          // request's failure clears any tile already showing, so a stale team never lingers.
          if (mine === stickerRequest) {
            teamSticker.visible = false;
            if (decal) decal.visible = true;
          }
          console.warn('Could not draw the team sticker; the sub goes without it.', error);
        });
    },
    update(sub, axes, dt, impact = 0) {
      clock += dt;
      const speed = Math.hypot(sub.velocity.x, sub.velocity.z);

      group.position.set(sub.position.x, sub.position.y, sub.position.z);
      group.rotation.y = sub.yaw;
      const k = 1 - Math.exp(-subModel.tiltResponse * dt);
      bank += (axes.turn * subModel.bankGain - bank) * k;
      pitch += (sub.velocity.y * subModel.pitchGain - pitch) * k;
      if (jolt) {
        if (impact > jolt.threshold) rollJolt = jolt.roll;
        else rollJolt *= Math.exp(-jolt.decay * dt);
      }
      body.rotation.set(pitch, 0, bank + rollJolt);
      body.position.y = subModel.bobAmplitude * Math.sin(clock * subModel.bobSpeed);
      propeller.rotation.z += (subModel.propellerIdle + speed) * dt * subModel.propellerGain;

      const { blink } = subModel;
      const blinkOn = clock % blink.period < blink.period / 2;
      mastTip.material.emissiveIntensity = blinkOn ? blink.on : blink.off;
      mastGlow.material.opacity = blinkOn ? 1 : 0;

      const sand = floorHeight(sub.position.x, sub.position.z, floor);
      shadow.position.set(sub.position.x, sand + 0.05, sub.position.z);
      shadow.rotation.z = sub.yaw;
      shadow.material.opacity = Math.max(subModel.shadowMinOpacity, 1 - (sub.position.y - sand) / subModel.shadowFadeHeight);

      propeller.getWorldPosition(emitter);
      trail.update(dt, emitter, speed);
    },
  };
}
