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

describe('openVideoModal progress and celebration', () => {
  const celebration = { celebrateMs: 1800, celebrateReducedMs: 900, confettiCount: 40 };

  function openWith(extra = {}) {
    let settled = null;
    const timers = [];
    const promise = openVideoModal({
      root,
      src: '/videos/team-1.mp4',
      title: 'Team 1',
      color: '#10c0c8',
      celebration,
      setTimer: (fn, ms) => timers.push({ fn, ms }),
      ...extra,
    }).then((result) => {
      settled = result;
      return result;
    });
    const video = root.querySelector('video');
    for (const [key, value] of Object.entries({ duration: 8, currentTime: 0, playbackRate: 1 })) {
      Object.defineProperty(video, key, { value, writable: true, configurable: true });
    }
    return { promise, video, timers, settled: () => settled };
  }

  const bar = () => root.querySelector('[role="progressbar"]');
  const timeLeft = () => root.querySelector('.video-modal__timeleft');
  const reward = () => root.querySelector('.video-modal__reward');

  it('shows an empty, read-only bar and no time left before the metadata', () => {
    openWith();
    expect(bar().getAttribute('aria-label')).toBe(VIDEO_COPY.progress);
    expect(bar().getAttribute('aria-valuemin')).toBe('0');
    expect(bar().hasAttribute('tabindex')).toBe(false);
    expect(root.querySelector('.video-modal__fill').style.width).toBe('0%');
    expect(timeLeft().textContent).toBe('');
    expect(reward().textContent).toBe(VIDEO_COPY.reward(1000));
  });

  it('fills with the watched share and shows the time left', () => {
    const { video } = openWith();
    video.duration = 130;
    video.dispatchEvent(new Event('loadedmetadata'));
    expect(bar().getAttribute('aria-valuemax')).toBe('130');
    expect(timeLeft().textContent).toBe('2:10 left');
    playThrough(video, 65);
    expect(root.querySelector('.video-modal__fill').style.width).toBe('50%');
    expect(bar().getAttribute('aria-valuenow')).toBe('65');
    expect(timeLeft().textContent).toBe('1:05 left');
    expect(bar().getAttribute('aria-valuetext')).toBe('1:05 left');
  });

  it('never shows progress beyond what the guard earned', () => {
    const { video } = openWith();
    video.duration = 100;
    video.dispatchEvent(new Event('loadedmetadata'));
    playThrough(video, 10);
    video.currentTime = 90;
    video.dispatchEvent(new Event('timeupdate'));
    expect(root.querySelector('.video-modal__fill').style.width).toBe('10%');
  });

  it('celebrates when fully watched, then resolves ended after the hold', async () => {
    const { promise, video, timers, settled } = openWith();
    playThrough(video, 8);
    video.dispatchEvent(new Event('ended'));
    const modal = root.querySelector('.video-modal');
    expect(modal.classList.contains('is-celebrating')).toBe(true);
    expect(reward().textContent).toBe(VIDEO_COPY.found(1000));
    expect(timeLeft().textContent).toBe(VIDEO_COPY.watched);
    expect(root.querySelector('.video-modal__fill').style.width).toBe('100%');
    expect(root.querySelector('[data-action="toggle"]').disabled).toBe(true);
    expect(root.querySelector('.video-modal__status').textContent).toBe(VIDEO_COPY.found(1000));
    expect(root.querySelectorAll('.video-modal__confetti span')).toHaveLength(40);
    expect(root.querySelector('.video-modal__confetti').getAttribute('aria-hidden')).toBe('true');
    await flush();
    expect(settled()).toBeNull();
    const hold = timers.find((t) => t.ms === 1800);
    expect(hold).toBeTruthy();
    hold.fn();
    await expect(promise).resolves.toBe('ended');
    expect(root.querySelector('.video-modal')).toBeNull();
  });

  it('skips the confetti and holds shorter under reduced motion', () => {
    const { video, timers } = openWith({ reducedMotion: true });
    playThrough(video, 8);
    video.dispatchEvent(new Event('ended'));
    expect(root.querySelectorAll('.video-modal__confetti span')).toHaveLength(0);
    expect(timers.some((t) => t.ms === 900)).toBe(true);
    expect(timers.some((t) => t.ms === 1800)).toBe(false);
  });

  it('closing during the celebration still counts the piece', async () => {
    const { promise, video } = openWith();
    playThrough(video, 8);
    video.dispatchEvent(new Event('ended'));
    root.querySelector('[data-action="close"]').click();
    await expect(promise).resolves.toBe('ended');
  });

  it('does not celebrate a video that ended without being watched', async () => {
    const { video, settled } = openWith();
    playThrough(video, 1);
    video.dispatchEvent(new Event('ended'));
    await flush();
    expect(root.querySelector('.video-modal').classList.contains('is-celebrating')).toBe(false);
    expect(settled()).toBeNull();
    expect(root.querySelector('.video-modal__status').textContent).toBe(VIDEO_COPY.keepWatching);
  });

  it('ignores a second ended during the hold', async () => {
    const { promise, video, timers } = openWith();
    playThrough(video, 8);
    video.dispatchEvent(new Event('ended'));
    video.dispatchEvent(new Event('ended'));
    expect(root.querySelectorAll('.video-modal__confetti span')).toHaveLength(40);
    expect(timers.filter((t) => t.ms === 1800)).toHaveLength(1);
    let count = 0;
    promise.then(() => { count += 1; });
    timers[0].fn();
    await expect(promise).resolves.toBe('ended');
    await flush();
    expect(count).toBe(1);
  });

  it('ignores a load error during the celebration', () => {
    const { video } = openWith();
    playThrough(video, 8);
    video.dispatchEvent(new Event('ended'));
    video.dispatchEvent(new Event('error'));
    expect(root.querySelector('[data-action="retry"]').hidden).toBe(true);
    expect(root.querySelector('.video-modal__status').textContent).toBe(VIDEO_COPY.found(1000));
  });

  it('moves focus from the disabled toggle to Close', () => {
    const { video } = openWith();
    root.querySelector('[data-action="toggle"]').focus();
    playThrough(video, 8);
    video.dispatchEvent(new Event('ended'));
    expect(document.activeElement).toBe(root.querySelector('[data-action="close"]'));
  });

  it('starts aria-valuemax at 1 and survives a NaN or Infinity duration', () => {
    const { video } = openWith();
    expect(bar().getAttribute('aria-valuemax')).toBe('1');
    for (const duration of [NaN, Infinity]) {
      video.duration = duration;
      video.dispatchEvent(new Event('durationchange'));
      video.dispatchEvent(new Event('timeupdate'));
      expect(root.querySelector('.video-modal__fill').style.width).toBe('0%');
      expect(timeLeft().textContent).toBe('');
      expect(bar().getAttribute('aria-valuemax')).toBe('1');
    }
  });

  it('hides the status line visually after the end but keeps its text', () => {
    const { video } = openWith();
    playThrough(video, 8);
    video.dispatchEvent(new Event('ended'));
    const status = root.querySelector('.video-modal__status');
    expect(status.classList.contains('is-visually-hidden')).toBe(true);
    expect(status.textContent).toBe(VIDEO_COPY.found(1000));
  });

  it('resolves ended once when Close is pressed and then the hold timer fires', async () => {
    const { promise, video, timers } = openWith();
    playThrough(video, 8);
    video.dispatchEvent(new Event('ended'));
    let count = 0;
    promise.then(() => { count += 1; });
    root.querySelector('[data-action="close"]').click();
    timers.find((t) => t.ms === 1800).fn();
    await expect(promise).resolves.toBe('ended');
    await flush();
    expect(count).toBe(1);
  });

  it('formats the new copy', () => {
    expect(VIDEO_COPY.timeLeft(130)).toBe('2:10 left');
    expect(VIDEO_COPY.timeLeft(64.2)).toBe('1:05 left');
    expect(VIDEO_COPY.reward(1000)).toBe('+1,000 at the end');
    expect(VIDEO_COPY.found(1000)).toBe('+1,000 piece found');
    expect(VIDEO_COPY.watched).toBe('Watched');
  });

  it('shows the in-English line only when the copy has one', () => {
    expect(VIDEO_COPY.inEnglish).toBe('');
    open();
    expect(root.querySelector('.video-modal__english')).toBeNull();
    root.replaceChildren();
    const before = VIDEO_COPY.inEnglish;
    VIDEO_COPY.inEnglish = 'Vídeo em inglês.';
    try {
      open();
      const lines = root.querySelectorAll('.video-modal__english');
      expect(lines.length).toBe(1);
      expect(lines[0].textContent).toBe('Vídeo em inglês.');
      expect(root.querySelector('.video-modal__title').nextElementSibling).toBe(lines[0]);
    } finally {
      VIDEO_COPY.inEnglish = before;
    }
  });

  it('marks the video title as English for screen readers', () => {
    open();
    expect(root.querySelector('.video-modal__title').lang).toBe('en');
  });
});
