import { describe, it, expect } from 'vitest';
import { config } from '../../shared/config.js';
import { createBubbleTrail } from '../../src/scene/bubble-trail.js';

describe('createBubbleTrail', () => {
  it('emits single bubbles on demand and ages them out with advance()', () => {
    const { trail } = config.torpedoModel;
    const bubbles = createBubbleTrail(trail, { maxSpeed: config.torpedoes.speed, color: config.torpedoModel.colors.trail });
    for (let i = 0; i < 3; i += 1) bubbles.emitAt({ x: i, y: 5, z: 0 });
    bubbles.advance(0.01);
    expect(bubbles.mesh.userData.alive).toBe(3);
    bubbles.advance(trail.lifeSec);
    expect(bubbles.mesh.userData.alive).toBe(0);
  });
});
