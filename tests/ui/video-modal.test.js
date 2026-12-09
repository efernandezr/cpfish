// @vitest-environment jsdom
import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';
import { openVideoModal } from '../../src/ui/video-modal.js';
import { VIDEO_COPY } from '../../src/ui/copy.js';

let root;

beforeEach(() => {
  root = document.createElement('div');
  document.body.append(root);
  // jsdom does not implement media playback, so stub the three methods the modal calls.
  vi.spyOn(HTMLMediaElement.prototype, 'play').mockImplementation(() => Promise.resolve());
  vi.spyOn(HTMLMediaElement.prototype, 'pause').mockImplementation(() => {});
  vi.spyOn(HTMLMediaElement.prototype, 'load').mockImplementation(() => {});
});

afterEach(() => {
  vi.useRealTimers();
  vi.restoreAllMocks();
  delete document.visibilityState;
  root.remove();
});

function open() {
  let settled = null;
  const promise = openVideoModal({ root, src: '/videos/team-1.mp4', title: 'Team 1' }).then((result) => {
    settled = result;
    return result;
  });
  const video = root.querySelector('video');
  // Make the media properties writable on this element so the test can drive playback.
  for (const [key, value] of Object.entries({ duration: 8, currentTime: 0, playbackRate: 1 })) {
    Object.defineProperty(video, key, { value, writable: true, configurable: true });
  }
  return { promise, video, settled: () => settled };
}

function playThrough(video, until) {
  for (let t = 0.25; t <= until + 1e-9; t += 0.25) {
    video.currentTime = t;
    video.dispatchEvent(new Event('timeupdate'));
  }
}

const flush = () => new Promise((resolve) => setTimeout(resolve, 0));

function hideTab() {
  Object.defineProperty(document, 'visibilityState', { value: 'hidden', configurable: true });
  document.dispatchEvent(new Event('visibilitychange'));
}

describe('openVideoModal', () => {
  it('shows the team name and a video without native controls', () => {
    const { video } = open();
    expect(root.querySelector('.video-modal__title').textContent).toBe('Team 1');
    expect(root.querySelector('[role="dialog"]')).not.toBeNull();
    expect(video.hasAttribute('controls')).toBe(false);
  });

  it('resolves "ended" and removes itself when the video was watched to the end', async () => {
    const { promise, video } = open();
    playThrough(video, 8);
    video.dispatchEvent(new Event('ended'));
    await expect(promise).resolves.toBe('ended');
    expect(root.querySelector('.video-modal')).toBeNull();
  });

  it('snaps a forward seek back and does not count a skipped video', async () => {
    const { video, settled } = open();
    playThrough(video, 1);
    video.currentTime = 7.9;
    video.dispatchEvent(new Event('seeking'));
    expect(video.currentTime).toBeCloseTo(1);
    video.dispatchEvent(new Event('ended'));
    await flush();
    expect(settled()).toBeNull();
    expect(root.querySelector('.video-modal__status').textContent).toBe(VIDEO_COPY.keepWatching);
  });

  it('pauses when the tab is hidden', () => {
    open();
    HTMLMediaElement.prototype.pause.mockClear();
    hideTab();
    expect(HTMLMediaElement.prototype.pause).toHaveBeenCalledTimes(1);
  });

  it('puts the playback speed back to 1', () => {
    const { video } = open();
    video.playbackRate = 2;
    video.dispatchEvent(new Event('ratechange'));
    expect(video.playbackRate).toBe(1);
  });

  it('resolves "closed" when the player closes it', async () => {
    const { promise } = open();
    root.querySelector('[data-action="close"]').click();
    await expect(promise).resolves.toBe('closed');
    expect(root.querySelector('.video-modal')).toBeNull();
  });

  it('stops listening to the tab after closing', async () => {
    const { promise } = open();
    root.querySelector('[data-action="close"]').click();
    await promise;
    HTMLMediaElement.prototype.pause.mockClear();
    hideTab();
    expect(HTMLMediaElement.prototype.pause).not.toHaveBeenCalled();
  });

  it('blocks the browser context menu on the video (its Loop option would stop "ended" firing)', () => {
    const { video } = open();
    const event = new Event('contextmenu', { cancelable: true });
    video.dispatchEvent(event);
    expect(event.defaultPrevented).toBe(true);
  });

  it('shows a retry button when the video fails to load', () => {
    const { video } = open();
    video.dispatchEvent(new Event('error'));
    expect(root.querySelector('[data-action="retry"]').hidden).toBe(false);
    expect(root.querySelector('.video-modal__status').textContent).toBe(VIDEO_COPY.failed);
  });

  it('shows the Play label and the pressPlay status when autoplay is blocked (NotAllowedError)', async () => {
    const blocked = Object.assign(new Error('blocked'), { name: 'NotAllowedError' });
    HTMLMediaElement.prototype.play.mockImplementation(() => Promise.reject(blocked));

    open();
    await flush();

    expect(root.querySelector('[data-action="toggle"]').textContent).toBe(VIDEO_COPY.play);
    expect(root.querySelector('.video-modal__status').textContent).toBe(VIDEO_COPY.pressPlay);
  });

  it('keeps the failed message and retry button when a load error is followed by a NotSupportedError rejection', async () => {
    const notSupported = Object.assign(new Error('not supported'), { name: 'NotSupportedError' });
    HTMLMediaElement.prototype.play.mockImplementation(() => Promise.reject(notSupported));

    const { video } = open();
    video.dispatchEvent(new Event('error'));
    await flush();

    expect(root.querySelector('.video-modal__status').textContent).toBe(VIDEO_COPY.failed);
    expect(root.querySelector('[data-action="retry"]').hidden).toBe(false);
  });

  it('fades and scales in with the transition timings', () => {
    openVideoModal({ root, src: '/videos/team-1.mp4', title: 'Team 1', transition: { inMs: 350, outMs: 250, startScale: 0.96 } });
    const modal = root.querySelector('.video-modal');
    expect(modal.style.getPropertyValue('--modal-in-ms')).toBe('350ms');
    expect(modal.style.getPropertyValue('--modal-out-ms')).toBe('250ms');
    expect(modal.style.getPropertyValue('--modal-start-scale')).toBe('0.96');
    expect(modal.classList.contains('is-entering')).toBe(false);
  });

  it('fades out for outMs before it removes itself and resolves', async () => {
    vi.useFakeTimers();
    let settled = null;
    openVideoModal({ root, src: '/videos/team-1.mp4', title: 'Team 1', transition: { inMs: 350, outMs: 250, startScale: 0.96 } }).then(
      (result) => {
        settled = result;
      },
    );
    root.querySelector('[data-action="close"]').click();
    expect(root.querySelector('.video-modal').classList.contains('is-leaving')).toBe(true);
    await vi.advanceTimersByTimeAsync(249);
    expect(settled).toBeNull();
    expect(root.querySelector('.video-modal')).not.toBeNull();
    await vi.advanceTimersByTimeAsync(1);
    expect(settled).toBe('closed');
    expect(root.querySelector('.video-modal')).toBeNull();
  });

  it('stops following the video as soon as it starts to fade out', async () => {
    vi.useFakeTimers();
    let settled = null;
    openVideoModal({ root, src: '/videos/team-1.mp4', title: 'Team 1', transition: { inMs: 350, outMs: 250, startScale: 0.96 } }).then(
      (result) => {
        settled = result;
      },
    );
    const video = root.querySelector('video');
    root.querySelector('[data-action="close"]').click();
    video.dispatchEvent(new Event('ended'));
    await vi.advanceTimersByTimeAsync(250);
    expect(settled).toBe('closed');
  });
});
