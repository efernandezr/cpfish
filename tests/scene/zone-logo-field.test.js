import { describe, it, expect } from 'vitest';
import * as THREE from 'three';
import { config } from '../../shared/config.js';
import { buildLogoField, logoFieldColliders, activateLogoField, frameBulbPoints } from '../../src/scene/zone-logo-field.js';
import { createLandmark, landmarkColliders } from '../../src/scene/landmarks.js';
import { boxOf } from '../helpers/zone-test-helpers.js';

const look = config.zoneModels['logo-field'];

describe('buildLogoField', () => {
  it('names every part: the board, no pixel letters, and the projector body and lens', () => {
    const field = buildLogoField(look);
    expect(field.name).toBe('logo-field');
    for (const name of ['billboard-posts', 'billboard-face', 'billboard-frame', 'projector-body', 'projector-lens']) {
      expect(field.getObjectByName(name), name).toBeDefined();
    }
    expect(field.getObjectByName('billboard-letters')).toBeUndefined();
  });

  it('puts the projector on the sand in front of the board, its lens toward the screen and lit on bloom', () => {
    const field = buildLogoField(look);
    const body = boxOf(field.getObjectByName('projector-body'));
    const lens = boxOf(field.getObjectByName('projector-lens'));
    expect(body.min.y).toBeCloseTo(look.projector.lift, 5);
    expect(body.max.x - body.min.x).toBeCloseTo(look.projector.box.width, 5);
    expect(lens.max.z).toBeCloseTo(body.min.z, 5);
    expect(lens.min.z).toBeGreaterThan(boxOf(field.getObjectByName('billboard-face')).max.z);
    expect(field.userData.lightMaterials).toContain(field.getObjectByName('projector-lens').material);
  });
});

describe('activateLogoField bulbs', () => {
  const run = (seasonal) => {
    const landmark = new THREE.Group();
    const update = activateLogoField(landmark, look, { projector: config.projector, titleText: 't', placeholder: () => null, seasonal });
    return { landmark, update };
  };
  const lights = config.christmas.lights;

  it('adds no bulbs with the season off', () => {
    expect(run(null).landmark.getObjectByName('light-string')).toBeUndefined();
  });

  it('strings the frame with bulbs that all lie outside the screen rectangle, and twinkles them', () => {
    const { landmark, update } = run({ lights });
    const string = landmark.getObjectByName('light-string');
    const bulbs = string.getObjectByName('light-string-bulbs');
    expect(bulbs.count).toBeGreaterThan(10);
    expect(string.getObjectByName('light-string-halo')).toBeUndefined();
    const { board } = look;
    const matrix = new THREE.Matrix4();
    const p = new THREE.Vector3();
    for (let i = 0; i < bulbs.count; i += 1) {
      bulbs.getMatrixAt(i, matrix);
      p.setFromMatrixPosition(matrix);
      const outside = Math.abs(p.x) > board.width / 2 || p.y < board.bottomY || p.y > board.bottomY + board.height;
      expect(outside, `bulb ${i}`).toBe(true);
    }
    const before = Array.from(bulbs.instanceColor.array);
    update(0.8, false);
    expect(Array.from(bulbs.instanceColor.array)).not.toEqual(before);
  });
});

describe('frameBulbPoints', () => {
  const { board } = look;
  const lights = config.christmas.lights;
  const points = frameBulbPoints(look, lights.spacing);

  it('lights every corner once and never stacks two bulbs', () => {
    for (let i = 0; i < points.length; i += 1) {
      for (let j = i + 1; j < points.length; j += 1) {
        expect(Math.hypot(points[i].x - points[j].x, points[i].y - points[j].y), `${i} and ${j}`).toBeGreaterThan(0.01);
      }
    }
    const halfW = board.width / 2 + board.frame;
    for (const x of [-halfW, halfW]) {
      for (const y of [board.bottomY - board.frame, board.bottomY + board.height + board.frame]) {
        const near = points.filter((p) => Math.abs(p.x - x) < 0.01 && Math.abs(p.y - y) < 0.01);
        expect(near.length, `corner ${x}, ${y}`).toBe(1);
      }
    }
  });

  it('keeps each whole bulb sphere outside the screen rectangle', () => {
    for (const p of points) {
      const clear = Math.max(Math.abs(p.x) - board.width / 2, p.y - (board.bottomY + board.height), board.bottomY - p.y);
      expect(clear - lights.radius).toBeGreaterThanOrEqual(0);
    }
  });
});

describe('logoFieldColliders', () => {
  it('makes the board, its posts and the projector box solid, matching what is drawn', () => {
    const colliders = logoFieldColliders(look);
    expect(colliders.map((c) => c.type)).toEqual(['box', 'cylinder', 'cylinder', 'box']);
    const field = buildLogoField(look);
    const board = new THREE.Box3().union(boxOf(field.getObjectByName('billboard-face'))).union(boxOf(field.getObjectByName('billboard-frame')));
    const [box, , , projector] = colliders;
    const near = (a, b) => expect(Math.abs(a - b)).toBeLessThanOrEqual(0.05);
    near(box.x - box.halfX, board.min.x);
    near(box.x + box.halfX, board.max.x);
    near(box.yMin, board.min.y);
    near(box.yMax, board.max.y);
    expect(box.z + box.halfZ).toBeGreaterThanOrEqual(board.max.z - 1e-6);
    expect(colliders.slice(1, 3).map((c) => c.x)).toEqual(look.posts.x);
    const body = boxOf(field.getObjectByName('projector-body'));
    near(projector.z - projector.halfZ, body.min.z);
    near(projector.yMax, body.max.y);
  });
});

describe('the dressed billboard in the tank', () => {
  it('merges the static parts per material and adds the screen, the reels and the cone', () => {
    const landmark = createLandmark('logo-field');
    const merged = landmark.children.filter((child) => child.isMesh);
    expect(merged.length).toBe(new Set(merged.map((mesh) => mesh.material)).size);
    expect(merged.length).toBeLessThanOrEqual(2);
    const projector = landmark.getObjectByName('projector');
    expect(projector.children.map((child) => child.name)).toEqual(['projector-screen', 'projector-reels', 'projector-cone']);
    expect(landmark.getObjectByName('projector-reels').isInstancedMesh).toBe(true);
    expect(typeof landmark.userData.update).toBe('function');
    expect(landmark.userData.projector.screen).toEqual({ x: 0, y: look.board.bottomY + look.board.height / 2, z: look.board.thickness / 2 + look.screenGap });
    expect(landmarkColliders('logo-field')).toEqual(logoFieldColliders(look));
  });

  it('costs 3 draw calls more than the merged board: screen, reels, cone (the letters are gone)', () => {
    const landmark = createLandmark('logo-field');
    let meshes = 0;
    landmark.traverse((object) => {
      if (object.isMesh) meshes += 1;
    });
    expect(meshes).toBe(2 + 3);
  });
});
