import { describe, it, expect } from 'vitest';
import { config } from '../../shared/config.js';
import { frameCount, frameAt, flickerOn, frameSource, nearScreen } from '../../src/game/projector-frames.js';

const { secondsPerFrame, flickerMs } = config.projector;
const FRAMES = ['01.jpg', '02.jpg', '03.jpg'];

describe('projector frames', () => {
  it('counts the title card plus one frame per image', () => {
    expect(frameCount([])).toBe(1);
    expect(frameCount(FRAMES)).toBe(4);
  });

  it('shows each frame 5 seconds, then loops back to the title', () => {
    expect(secondsPerFrame).toBe(5);
    expect([0, 4.99, 5, 10, 15, 19.99, 20, 25].map((t) => frameAt(t, 4, secondsPerFrame))).toEqual([0, 0, 1, 2, 3, 3, 0, 1]);
    expect(frameAt(123, 1, secondsPerFrame)).toBe(0);
    expect(frameAt(-1, 4, secondsPerFrame)).toBe(0);
  });

  it('flickers for the first 250 ms of every frame change, never at the very start', () => {
    expect(flickerMs).toBe(250);
    expect(flickerOn(0.1, secondsPerFrame, flickerMs)).toBe(false);
    expect(flickerOn(5.1, secondsPerFrame, flickerMs)).toBe(true);
    expect(flickerOn(5.3, secondsPerFrame, flickerMs)).toBe(false);
    expect(flickerOn(10.24, secondsPerFrame, flickerMs)).toBe(true);
  });

  it('draws the title, a loaded image, or a placeholder for a missing one', () => {
    const image = { width: 1024 };
    const loaded = new Map([['02.jpg', image]]);
    expect(frameSource(0, FRAMES, loaded)).toEqual({ kind: 'title' });
    expect(frameSource(1, FRAMES, loaded)).toEqual({ kind: 'placeholder', number: 1 });
    expect(frameSource(2, FRAMES, loaded)).toEqual({ kind: 'image', file: '02.jpg', image });
  });

  it('loads the images once the sub is within 35 of the screen', () => {
    const screen = { x: 0, y: 9, z: -46 };
    expect(config.projector.loadRadius).toBe(35);
    expect(nearScreen({ x: 0, y: 8, z: 42 }, screen, 35)).toBe(false);
    expect(nearScreen({ x: 0, y: 9, z: -11 }, screen, 35)).toBe(true);
    expect(nearScreen({ x: 20, y: 9, z: -20 }, screen, 35)).toBe(true);
  });
});
