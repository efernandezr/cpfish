import { describe, it, expect, vi } from 'vitest';
import { createLoop } from '../../src/game/loop.js';

function fakeFrames() {
  let pending = null;
  return {
    raf: (fn) => {
      pending = fn;
      return 1;
    },
    caf: () => {
      pending = null;
    },
    tick(time) {
      const fn = pending;
      pending = null;
      fn?.(time);
    },
    get scheduled() {
      return pending !== null;
    },
  };
}

function setup() {
  const frames = fakeFrames();
  const update = vi.fn();
  const render = vi.fn();
  const loop = createLoop({ update, render, raf: frames.raf, caf: frames.caf });
  return { frames, update, render, loop };
}

describe('createLoop', () => {
  it('passes delta time in seconds, 0 on the first frame', () => {
    const { frames, update, loop } = setup();
    loop.start();
    frames.tick(1000);
    frames.tick(1016);
    expect(update.mock.calls[0][0]).toBe(0);
    expect(update.mock.calls[1][0]).toBeCloseTo(0.016);
  });

  it('caps a long gap at 0.1 s', () => {
    const { frames, update, loop } = setup();
    loop.start();
    frames.tick(1000);
    frames.tick(6000);
    expect(update.mock.calls[1][0]).toBe(0.1);
  });

  it('skips update but keeps rendering while paused', () => {
    const { frames, update, render, loop } = setup();
    loop.start();
    loop.pause();
    frames.tick(1000);
    frames.tick(1016);
    expect(update).not.toHaveBeenCalled();
    expect(render).toHaveBeenCalledTimes(2);
    expect(loop.isPaused()).toBe(true);
    loop.resume();
    frames.tick(1032);
    expect(update).toHaveBeenCalledTimes(1);
  });

  it('stops scheduling frames after stop()', () => {
    const { frames, loop } = setup();
    loop.start();
    frames.tick(1000);
    loop.stop();
    expect(frames.scheduled).toBe(false);
  });

  it('stops even when stop() is called from inside update', () => {
    const frames = fakeFrames();
    let loop;
    loop = createLoop({ update: () => loop.stop(), render: () => {}, raf: frames.raf, caf: frames.caf });
    loop.start();
    frames.tick(1000);
    expect(frames.scheduled).toBe(false);
  });

  it('ignores a second start()', () => {
    const { frames, update, loop } = setup();
    loop.start();
    loop.start();
    frames.tick(1000);
    expect(update).toHaveBeenCalledTimes(1);
  });
});
