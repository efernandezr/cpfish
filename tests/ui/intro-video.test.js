// @vitest-environment jsdom
import { describe, it, expect, beforeEach, afterEach, vi } from 'vitest';
import { config } from '../../shared/config.js';
import { preloadIntro, playIntro } from '../../src/ui/intro-video.js';
import { INTRO_COPY } from '../../src/ui/copy.js';

const intro = config.intro;
const DURATION = 7.072;

let root;
let clock;
let frames;
let timers;
let playCalls;
let playResult;

// jsdom has no media pipeline: play(), pause() and load() are stubbed per test, the duration and
// the current time are set by hand, and the media events are dispatched by the test.
beforeEach(() => {
  root = document.createElement('div');
  document.body.append(root);
  clock = 0;
  frames = [];
  timers = [];
  playCalls = [];
  playResult = () => Promise.resolve();
  HTMLMediaElement.prototype.play = vi.fn(function play() {
    playCalls.push(this.muted);
    return playResult();
  });
  HTMLMediaElement.prototype.pause = vi.fn();
  HTMLMediaElement.prototype.load = vi.fn();
});

afterEach(() => {
  // Finishes a layer a test left open, so its document listeners do not survive it.
  document.dispatchEvent(new KeyboardEvent('keydown', { code: 'Escape', bubbles: true, cancelable: true }));
  root.remove();
  vi.restoreAllMocks();
});

const options = () => ({
  doc: document,
  now: () => clock,
  frame: (fn) => {
    frames.push(fn);
    return frames.length;
  },
  cancelFrame: () => {},
  setTimer: (fn, ms) => {
    timers.push({ fn, at: clock + ms, cleared: false });
    return timers.length;
  },
  clearTimer: (id) => {
    if (id) timers[id - 1].cleared = true;
  },
});

// Moves the wall clock by ms, firing the timers that come due, then runs one frame.
function tick(ms = 16) {
  clock += ms;
  for (const timer of timers) {
    if (!timer.cleared && timer.at <= clock) {
      timer.cleared = true;
      timer.fn();
    }
  }
  const pending = frames.splice(0);
  for (const fn of pending) fn();
}

const flush = () => new Promise((resolve) => setTimeout(resolve, 0));

function start(model = {}) {
  const video = preloadIntro(intro, { doc: document });
  Object.defineProperty(video, 'duration', { value: DURATION, configurable: true, writable: true });
  let current = 0;
  Object.defineProperty(video, 'currentTime', {
    configurable: true,
    get: () => current,
    set: (value) => {
      current = value;
    },
  });
  const onRunLead = vi.fn();
  const onPlaying = vi.fn();
  const handle = playIntro(root, { intro, muted: false, reducedMotion: false, ending: 'crossfade', video, onRunLead, onPlaying, ...model }, options());
  return { video, handle, onRunLead, onPlaying };
}

const layer = () => root.querySelector('.intro');
const skip = () => root.querySelector('.intro__skip');
const ring = () => root.querySelector('.intro__ring');
const playButton = () => root.querySelector('.intro__play');
const key = (code, target = document) => {
  const event = new KeyboardEvent('keydown', { code, key: code === 'Space' ? ' ' : code, bubbles: true, cancelable: true });
  target.dispatchEvent(event);
  return event;
};
// Playback begins: the element reports playing and the time moves.
function playing(video) {
  video.dispatchEvent(new Event('playing'));
}

describe('preloadIntro', () => {
  it('makes the video element early, with the poster, autoload and no controls, off the document', () => {
    const video = preloadIntro(intro, { doc: document });
    expect(video.tagName).toBe('VIDEO');
    expect(video.getAttribute('poster')).toBe(intro.poster);
    expect(video.getAttribute('src')).toBe(intro.src);
    expect(video.getAttribute('preload')).toBe('auto');
    expect(video.hasAttribute('playsinline')).toBe(true);
    expect(video.hasAttribute('controls')).toBe(false);
    expect(video.isConnected).toBe(false);
    expect(HTMLMediaElement.prototype.load).toHaveBeenCalledTimes(1);
  });
});

describe('playIntro: opening', () => {
  it('shows the layer with the poster video, no caption, the ring hidden and Skip waiting', () => {
    start();
    expect(layer()).not.toBeNull();
    expect(layer().getAttribute('aria-label')).toBe(INTRO_COPY.label);
    expect(root.querySelector('.intro video').getAttribute('poster')).toBe(intro.poster);
    expect(root.querySelector('.intro__caption')).toBeNull();
    expect(layer().textContent).not.toContain('GDM');
    expect(ring().hidden).toBe(true);
    expect(skip().textContent).toBe(INTRO_COPY.skip);
    expect(skip().classList.contains('is-waiting')).toBe(true);
    expect(playButton().hidden).toBe(true);
    tick();
    expect(layer().classList.contains('is-in')).toBe(true);
    expect(layer().style.getPropertyValue('--intro-in-ms')).toBe(`${intro.fadeInMs}ms`);
  });

  it('plays with the game sound setting at once, through the Dive in gesture', () => {
    start({ muted: false });
    expect(playCalls).toEqual([false]);
  });

  it('plays muted when the game is muted', () => {
    start({ muted: true });
    expect(playCalls).toEqual([true]);
  });

  it('adopts a preloaded element rather than making a second one', () => {
    const { video } = start();
    expect(root.querySelector('.intro video')).toBe(video);
    expect(root.querySelectorAll('video')).toHaveLength(1);
  });

  it('makes its own element when none was preloaded', () => {
    playIntro(root, { intro, video: null }, options());
    expect(root.querySelector('.intro video').getAttribute('src')).toBe(intro.src);
  });
});

describe('playIntro: the timeline', () => {
  it('shows Skip after 0.5 s of wall time', () => {
    start();
    tick(400);
    expect(skip().classList.contains('is-waiting')).toBe(true);
    tick(100);
    expect(skip().classList.contains('is-waiting')).toBe(false);
  });

  it('shows Skip at once under reduced motion', () => {
    start({ reducedMotion: true });
    tick();
    expect(skip().classList.contains('is-waiting')).toBe(false);
    expect(layer().style.getPropertyValue('--intro-in-ms')).toBe('0ms');
  });

  it('shows the ring after 1.5 s without playback and hides it once playing', () => {
    const { video } = start();
    tick(1500);
    expect(ring().hidden).toBe(false);
    expect(ring().getAttribute('aria-label')).toBe(INTRO_COPY.loading);
    playing(video);
    tick();
    expect(ring().hidden).toBe(true);
  });

  it('tells the game playback has begun, once', () => {
    const { video, onPlaying } = start();
    playing(video);
    playing(video);
    expect(onPlaying).toHaveBeenCalledTimes(1);
  });

  it('asks for the run 0.8 s before the end, once', () => {
    const { video, onRunLead } = start();
    playing(video);
    video.currentTime = DURATION - 0.9;
    tick();
    expect(onRunLead).not.toHaveBeenCalled();
    video.currentTime = DURATION - 0.79;
    tick();
    tick();
    expect(onRunLead).toHaveBeenCalledTimes(1);
  });
});

describe('playIntro: the endings', () => {
  it('ends with a crossfade: the layer fades over crossfadeMs, the bubbles rise, then it resolves ended', async () => {
    const { video, handle, onRunLead } = start();
    playing(video);
    video.currentTime = DURATION;
    video.dispatchEvent(new Event('ended'));
    expect(onRunLead).toHaveBeenCalledTimes(1);
    expect(layer().classList.contains('is-out')).toBe(true);
    expect(layer().style.getPropertyValue('--intro-out-ms')).toBe(`${intro.crossfadeMs}ms`);
    const bubbles = root.querySelector('.intro-bubbles');
    expect(bubbles.querySelectorAll('.intro-bubbles__bubble')).toHaveLength(intro.bubbles.count);
    expect(HTMLMediaElement.prototype.pause).toHaveBeenCalled();
    let result = null;
    handle.done.then((value) => {
      result = value;
    });
    tick(intro.crossfadeMs - 1);
    await flush();
    expect(result).toBeNull();
    expect(layer()).not.toBeNull();
    tick(1);
    await flush();
    expect(result).toEqual({ outcome: 'ended' });
    expect(layer()).toBeNull();
    tick(intro.bubbles.riseMs + intro.bubbles.maxDelayMs);
    expect(root.querySelector('.intro-bubbles')).toBeNull();
  });

  it('skips on the button with the faster crossfade, fires the run lead first, and resolves skipped', async () => {
    const { video, handle, onRunLead } = start();
    playing(video);
    tick(600);
    skip().click();
    expect(onRunLead).toHaveBeenCalledTimes(1);
    expect(layer().style.getPropertyValue('--intro-out-ms')).toBe(`${intro.skipOutMs}ms`);
    tick(intro.skipOutMs);
    await flush();
    await expect(handle.done).resolves.toEqual({ outcome: 'skipped' });
  });

  it('skips on Escape anywhere, even before the button shows', async () => {
    const { handle } = start();
    tick(100);
    key('Escape');
    tick(intro.skipOutMs);
    await flush();
    await expect(handle.done).resolves.toEqual({ outcome: 'skipped' });
  });

  it('keeps the Escape that skips from reaching the window (the game pause handler listens there)', () => {
    start();
    tick(100);
    const onWindow = vi.fn();
    window.addEventListener('keydown', onWindow);
    try {
      key('Escape');
    } finally {
      window.removeEventListener('keydown', onWindow);
    }
    expect(onWindow).not.toHaveBeenCalled();
    expect(layer().classList.contains('is-out')).toBe(true);
  });

  it('ignores Space on the button and on the layer: the fire key never skips', async () => {
    const { video, handle } = start();
    playing(video);
    tick(600);
    skip().focus();
    const onButton = key('Space', skip());
    expect(onButton.defaultPrevented).toBe(true);
    key('Space', layer());
    tick(100);
    expect(layer()).not.toBeNull();
    let settled = false;
    handle.done.then(() => {
      settled = true;
    });
    await flush();
    expect(settled).toBe(false);
  });

  it('fades through the deep blue for the blue ending, no bubbles', async () => {
    const { video, handle } = start({ ending: 'blue' });
    playing(video);
    video.dispatchEvent(new Event('ended'));
    const half = intro.blueFadeMs / 2;
    expect(layer().classList.contains('is-blue-in')).toBe(true);
    expect(layer().style.getPropertyValue('--intro-out-ms')).toBe(`${half}ms`);
    expect(layer().style.getPropertyValue('--intro-lift-ms')).toBe(`${half}ms`);
    expect(root.querySelector('.intro-bubbles')).toBeNull();
    tick(half);
    expect(layer().classList.contains('is-blue-out')).toBe(true);
    tick(half);
    await flush();
    await expect(handle.done).resolves.toEqual({ outcome: 'ended' });
    expect(layer()).toBeNull();
  });

  it('cuts at once under reduced motion, no bubbles', async () => {
    const { video, handle } = start({ reducedMotion: true });
    playing(video);
    video.dispatchEvent(new Event('ended'));
    await flush();
    await expect(handle.done).resolves.toEqual({ outcome: 'ended' });
    expect(layer()).toBeNull();
    expect(root.querySelector('.intro-bubbles')).toBeNull();
  });
});

describe('playIntro: when the video cannot play', () => {
  it('retries muted when play() is refused with sound, and keeps going', async () => {
    let calls = 0;
    playResult = () => {
      calls += 1;
      return calls === 1 ? Promise.reject(Object.assign(new Error('blocked'), { name: 'NotAllowedError' })) : Promise.resolve();
    };
    const { video } = start();
    await flush();
    expect(playCalls).toEqual([false, true]);
    expect(video.muted).toBe(true);
    expect(playButton().hidden).toBe(true);
  });

  it('shows one Play intro button when the muted retry is refused too; its click plays with the game setting', async () => {
    playResult = () => Promise.reject(Object.assign(new Error('blocked'), { name: 'NotAllowedError' }));
    const { video } = start();
    await flush();
    expect(playCalls).toEqual([false, true]);
    expect(playButton().hidden).toBe(false);
    expect(playButton().textContent).toBe(INTRO_COPY.play);
    playResult = () => Promise.resolve();
    playButton().click();
    expect(playCalls).toEqual([false, true, false]);
    expect(video.muted).toBe(false);
    expect(playButton().hidden).toBe(true);
  });

  it('gives up quietly after 8 s without playback: resolves failed, no run lead, the layer gone', async () => {
    const { handle, onRunLead } = start();
    tick(7999);
    expect(layer()).not.toBeNull();
    tick(1);
    await flush();
    await expect(handle.done).resolves.toEqual({ outcome: 'failed' });
    expect(onRunLead).not.toHaveBeenCalled();
    expect(layer()).toBeNull();
  });

  it('gives up at once on a media error', async () => {
    const { video, handle } = start();
    video.dispatchEvent(new Event('error'));
    await flush();
    await expect(handle.done).resolves.toEqual({ outcome: 'failed' });
    expect(layer()).toBeNull();
  });

  it('does not count hidden time toward the give-up, and pauses while hidden', () => {
    const { video } = start();
    const visibility = vi.spyOn(document, 'visibilityState', 'get');
    visibility.mockReturnValue('hidden');
    document.dispatchEvent(new Event('visibilitychange'));
    expect(HTMLMediaElement.prototype.pause).toHaveBeenCalledTimes(1);
    tick(9000);
    expect(layer()).not.toBeNull();
    visibility.mockReturnValue('visible');
    document.dispatchEvent(new Event('visibilitychange'));
    expect(playCalls).toHaveLength(2);
    tick(7000);
    expect(layer()).not.toBeNull();
    tick(1000);
    expect(layer()).toBeNull();
    expect(video.isConnected).toBe(false);
  });
});

describe('playIntro: mute', () => {
  it('follows the game mute setting while playing', () => {
    const { video, handle } = start({ muted: false });
    handle.setMuted(true);
    expect(video.muted).toBe(true);
    handle.setMuted(false);
    expect(video.muted).toBe(false);
  });
});
