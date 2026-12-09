import { describe, it, expect } from 'vitest';
import { config } from '../../shared/config.js';
import { createPieceModels } from '../../src/scene/piece-models.js';

// Just enough of a 2D canvas for the radial halo textures.
function fakeDoc() {
  return {
    createElement() {
      const context = { fillStyle: '', createRadialGradient: () => ({ addColorStop() {} }), fillRect() {} };
      return { width: 0, height: 0, getContext: () => context };
    },
  };
}

const make = () => createPieceModels(config.pieces, { doc: fakeDoc() });
const part = (models, id, name) => models.group.getObjectByName(`piece-${id}-${name}`);

describe('createPieceModels', () => {
  it('shares one jigsaw geometry across the pieces, one token and one halo each', () => {
    const models = make();
    const geometries = new Set(config.pieces.map((piece) => part(models, piece.id, 'token').geometry));
    expect(geometries.size).toBe(1);
    expect(part(models, 1, 'token').geometry.type).toBe('ExtrudeGeometry');
    for (const piece of config.pieces) {
      const meshes = [];
      part(models, piece.id, 'token').parent.traverse((child) => {
        if (child.isMesh || child.isSprite) meshes.push(child);
      });
      // token, halo, and the check ring (hidden until found)
      expect(meshes).toHaveLength(3);
    }
  });

  it('starts every piece as a jigsaw token in its own color, glowing and haloed in that color, with its check ring hidden', () => {
    const models = make();
    for (const piece of config.pieces) {
      const token = part(models, piece.id, 'token');
      expect(token.material.color.getHex()).toBe(piece.color);
      expect(token.material.emissive.getHex()).toBe(piece.color);
      expect(token.material.emissiveIntensity).toBeCloseTo(config.pieceModel.emissiveIntensity);
      expect(part(models, piece.id, 'glow').material.color.getHex()).toBe(piece.color);
      expect(part(models, piece.id, 'check').visible).toBe(false);
      expect(models.isFound(piece.id)).toBe(false);
    }
  });

  it('turns a found piece into a green beacon with a check ring, where it stands', () => {
    const models = make();
    models.markFound(2);
    expect(models.isFound(2)).toBe(true);
    expect(part(models, 2, 'token').material.color.getHex()).toBe(config.pieceBeacon.color);
    expect(part(models, 2, 'check').visible).toBe(true);
    expect(part(models, 2, 'token').parent.visible).toBe(true);
    expect(part(models, 2, 'glow').material.color.getHex()).toBe(0xffffff);
    expect(part(models, 1, 'token').material.color.getHex()).toBe(config.pieces[0].color);
  });

  it('stops a found piece pulsing and bobbing, and keeps its ring turning', () => {
    const models = make();
    models.markFound(2);
    models.update(1);
    const glow = part(models, 2, 'glow').material.opacity;
    const y = part(models, 2, 'token').parent.position.y;
    const ring = part(models, 2, 'check').rotation.y;
    models.update(2.3);
    expect(part(models, 2, 'glow').material.opacity).toBe(glow);
    expect(part(models, 2, 'token').parent.position.y).toBe(y);
    expect(part(models, 2, 'check').rotation.y).not.toBe(ring);
  });

  it('keeps unfound pieces pulsing', () => {
    const models = make();
    models.update(1);
    const glow = part(models, 1, 'glow').material.opacity;
    models.update(1.4);
    expect(part(models, 1, 'glow').material.opacity).not.toBe(glow);
  });

  it('resets every piece to the unfound look', () => {
    const models = make();
    models.markFound(3);
    models.reset();
    expect(models.isFound(3)).toBe(false);
    expect(part(models, 3, 'check').visible).toBe(false);
    expect(part(models, 3, 'token').material.color.getHex()).toBe(config.pieces[2].color);
    expect(part(models, 3, 'token').material.emissive.getHex()).toBe(config.pieces[2].color);
    expect(part(models, 3, 'glow').material.color.getHex()).toBe(config.pieces[2].color);
  });
});
