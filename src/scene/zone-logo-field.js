import * as THREE from 'three';
import { namedPart, rodGeometry, createZoneMaterials } from './part-helpers.js';
import { createProjector, projectorLayout } from './projector.js';
import { createLightString } from './light-string.js';

// Zone 5 (Enablement Team, marketing technology as a crop): a billboard on two posts facing +Z toward the
// middle of the tank, its face a projector screen since Plan 4 (spec 5.1), and on the sand in front
// of it the projector: a dark box with its lens toward the screen (the lens glows on bloom).
// activateLogoField() adds the moving parts (projector.js: the screen, the reels, the light cone).
// The rows of logo plants in front of it are planted by environment.js from look.logoPlants
// (logo-plants.js). Colors, main dimensions and collider sizes: config.zoneModels['logo-field'].

// Secondary shape constants (ruling P10).
const POST_SEGMENTS = 12;
const BRACE = { radius: 0.12, at: 0.55 };
const LENS_SEGMENTS = 16;

// A box of the given size with its center at (x, y, z).
function boxAt(width, height, depth, x, y, z) {
  const box = new THREE.BoxGeometry(width, height, depth);
  box.translate(x, y, z);
  return box;
}

function buildPosts(look, material) {
  const { board, posts, colors } = look;
  const legs = posts.x.map((x) => {
    const leg = new THREE.CylinderGeometry(posts.radius, posts.radius, board.bottomY, POST_SEGMENTS);
    leg.translate(x, board.bottomY / 2, 0);
    return leg;
  });
  const braceY = board.bottomY * BRACE.at;
  const brace = rodGeometry({ x: posts.x[0], y: braceY, z: 0 }, { x: posts.x[posts.x.length - 1], y: braceY, z: 0 }, BRACE.radius);
  return namedPart('billboard-posts', [...legs, brace], colors.post, material);
}

// The matte white face, and the frame around it: four bars flush with the face's edges, as deep
// as the face plus the screen's gap, their backs level with the face's back.
function buildBoard(look, material) {
  const { board, screenGap, colors } = look;
  const { width, height, bottomY, thickness, frame } = board;
  const y = bottomY + height / 2;
  const face = namedPart('billboard-face', boxAt(width, height, thickness, 0, y, 0), colors.face, material);
  const depth = thickness + screenGap;
  const z = -thickness / 2 + depth / 2;
  const bars = [
    boxAt(width + 2 * frame, frame, depth, 0, bottomY + height + frame / 2, z),
    boxAt(width + 2 * frame, frame, depth, 0, bottomY - frame / 2, z),
    boxAt(frame, height, depth, -(width + frame) / 2, y, z),
    boxAt(frame, height, depth, (width + frame) / 2, y, z),
  ];
  return [face, namedPart('billboard-frame', bars, colors.frame, material)];
}

// The projector's box on the sand and its lens toward the screen (-Z).
function buildProjectorBody(look, materials) {
  const { projector, colors } = look;
  const { box, lens, lift, z } = projector;
  const body = namedPart('projector-body', boxAt(box.width, box.height, box.depth, 0, lift + box.height / 2, z), colors.projector, materials.opaque);
  const glass = new THREE.CylinderGeometry(lens.radius, lens.radius, lens.length, LENS_SEGMENTS);
  glass.rotateX(Math.PI / 2);
  glass.translate(0, lift + box.height / 2, z - box.depth / 2 - lens.length / 2);
  return [body, namedPart('projector-lens', glass, colors.lens, materials.lights)];
}

export function buildLogoField(look) {
  const materials = createZoneMaterials('logo-field', look);
  const group = new THREE.Group();
  group.name = 'logo-field';
  group.add(buildPosts(look, materials.opaque), ...buildBoard(look, materials.opaque), ...buildProjectorBody(look, materials));
  group.userData.lightMaterials = [materials.lights];
  return group;
}

// Adds the projector's screen, reels and cone after the merge (createLandmark), keeps its handle
// on landmark.userData.projector (environment.js hands it to the game, which loads the images
// once the sub is near), and returns the update the environment runs with the tank's time.
// In the season, a string of bulbs runs along the frame's outer edge (never over the screen) and
// twinkles with the tank's time.
export function activateLogoField(landmark, look, options) {
  const projector = createProjector(look, options.projector, options);
  landmark.add(projector.group);
  landmark.userData.projector = { ...projector, screen: projectorLayout(look).screen };
  if (!options.seasonal?.lights) return projector.update;
  const lights = options.seasonal.lights;
  const string = createLightString(frameBulbPoints(look, lights.spacing), lights, { halo: false });
  landmark.add(string.group);
  return (time, ...rest) => {
    projector.update(time, ...rest);
    string.update(time, false);
  };
}

// Bulb centres on the rectangle through the frame's outer edge, about `spacing` apart, in the
// landmark's local coordinates. The loop runs top left to right, right side down, bottom right to
// left, left side up; each side starts on a corner and stops short of the next, so every corner
// holds exactly one bulb. The frame is as wide as a bulb's radius or more, so no bulb's sphere
// reaches the screen (a test holds that).
export function frameBulbPoints(look, spacing) {
  const { board, screenGap } = look;
  const halfW = board.width / 2 + board.frame;
  const bottom = board.bottomY - board.frame;
  const top = board.bottomY + board.height + board.frame;
  const z = board.thickness / 2 + screenGap;
  const across = Math.max(1, Math.round((2 * halfW) / spacing));
  const up = Math.max(1, Math.round((top - bottom) / spacing));
  const points = [];
  for (let i = 0; i < across; i += 1) points.push({ x: -halfW + (2 * halfW * i) / across, y: top, z });
  for (let i = 0; i < up; i += 1) points.push({ x: halfW, y: top - ((top - bottom) * i) / up, z });
  for (let i = 0; i < across; i += 1) points.push({ x: halfW - (2 * halfW * i) / across, y: bottom, z });
  for (let i = 0; i < up; i += 1) points.push({ x: -halfW, y: bottom + ((top - bottom) * i) / up, z });
  return points;
}

// The board with its frame as one box, the two posts, and the projector's box. The logo plants
// stay soft.
export function logoFieldColliders(look) {
  const { board, posts, screenGap, projector } = look;
  return [
    {
      type: 'box',
      x: 0,
      z: 0,
      halfX: board.width / 2 + board.frame,
      halfZ: board.thickness / 2 + screenGap,
      yaw: 0,
      yMin: board.bottomY - board.frame,
      yMax: board.bottomY + board.height + board.frame,
    },
    ...posts.x.map((x) => ({ type: 'cylinder', x, z: 0, radius: posts.radius, yMin: 0, yMax: board.bottomY })),
    {
      type: 'box',
      x: 0,
      z: projector.z,
      halfX: projector.box.width / 2,
      halfZ: projector.box.depth / 2,
      yaw: 0,
      yMin: 0,
      yMax: projector.lift + projector.box.height,
    },
  ];
}
