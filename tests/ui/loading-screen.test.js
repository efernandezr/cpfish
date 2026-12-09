// @vitest-environment jsdom
import { describe, it, expect, beforeEach } from 'vitest';
import { readFileSync } from 'node:fs';
import { config } from '../../shared/config.js';
import { driveLoadingScreen } from '../../src/ui/loading-screen.js';

// The real markup from index.html, with a hand-driven clock, frame queue and timers.
let layer;
let clock;
let frames;
let timers;

beforeEach(() => {
  const page = new DOMParser().parseFromString(readFileSync('index.html', 'utf8'), 'text/html');
  document.body.replaceChildren(document.importNode(page.getElementById('loading'), true));
  layer = document.getElementById('loading');
  clock = 0;
  frames = [];
  timers = [];
});

const drive = (options = {}) =>
  driveLoadingScreen(layer, config.loading, {
    now: () => clock,
    frame: (fn) => frames.push(fn),
    wait: (ms, fn) => timers.push({ ms, fn }),
    ...options,
  });

// Moves the clock to `sec` and runs one queued frame.
function runFrameAt(sec) {
  clock = sec;
  const next = frames.shift();
  next?.();
}

const bar = () => layer.querySelector('[role="progressbar"]');

describe('driveLoadingScreen', () => {
  it('moves the bar and its aria value with the elapsed time', () => {
    drive();
    expect(bar().getAttribute('aria-valuenow')).toBe('0');
    runFrameAt(config.loading.minSec / 2);
    const now = Number(bar().getAttribute('aria-valuenow'));
    expect(now).toBeGreaterThan(0);
    expect(now).toBeLessThan(100);
    expect(layer.querySelector('.loading__fill').style.transform).toMatch(/^scaleX\(0\.\d+\)$/);
  });

  it('waits for the first frame even after the minimum time', () => {
    drive();
    runFrameAt(config.loading.minSec + 2);
    expect(layer.classList.contains('is-leaving')).toBe(false);
    expect(frames).toHaveLength(1);
  });

  it('fades out and removes itself once ready and past the minimum time, resolving done at the fade', async () => {
    const screen = drive();
    let opened = false;
    screen.done.then(() => {
      opened = true;
    });
    screen.markReady();
    runFrameAt(config.loading.minSec);
    expect(bar().getAttribute('aria-valuenow')).toBe('100');
    expect(layer.classList.contains('is-leaving')).toBe(true);
    await Promise.resolve();
    expect(opened).toBe(true);
    expect(timers).toEqual([{ ms: config.loading.fadeSec * 1000, fn: expect.any(Function) }]);
    expect(document.getElementById('loading')).not.toBeNull();
    timers[0].fn();
    expect(document.getElementById('loading')).toBeNull();
  });

  it('removes itself at once when dismissed', () => {
    drive().dismiss();
    expect(timers[0].ms).toBe(0);
    timers[0].fn();
    expect(document.getElementById('loading')).toBeNull();
  });

  it('skips the fade with reduced motion', () => {
    const screen = drive({ reducedMotion: true });
    screen.markReady();
    runFrameAt(config.loading.minSec);
    expect(timers[0].ms).toBe(0);
  });

  it('keeps the fill still with reduced motion, while the aria value still advances', () => {
    const fill = layer.querySelector('.loading__fill');
    const initialTransform = fill.style.transform;
    drive({ reducedMotion: true });
    runFrameAt(config.loading.minSec / 2);
    expect(fill.style.transform).toBe(initialTransform);
    expect(Number(bar().getAttribute('aria-valuenow'))).toBeGreaterThan(0);
  });
});

describe('the loading markup in index.html', () => {
  it('shows the banner, square below an aspect of 1.1, with a labelled progress bar', () => {
    const source = layer.querySelector('picture source');
    expect(source.getAttribute('media')).toBe('(max-aspect-ratio: 11/10)');
    expect(source.getAttribute('srcset')).toBe('/brand/game/banner-square.jpg');
    expect(layer.querySelector('picture img').getAttribute('src')).toBe('/brand/game/banner.jpg');
    const progress = bar();
    expect(progress.getAttribute('aria-valuemin')).toBe('0');
    expect(progress.getAttribute('aria-valuemax')).toBe('100');
    expect(document.getElementById(progress.getAttribute('aria-labelledby'))).not.toBeNull();
  });
});
