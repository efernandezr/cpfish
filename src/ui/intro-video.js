// The intro video (Plan 4g spec 4): a full-screen cutscene over the running tank, once per browser
// after the first Dive in. preloadIntro(intro) makes the <video> early (the title's Start) so it
// loads while the player reads How to play; playIntro(root, model, options) shows it and gives
//   { done, setMuted }: done resolves { outcome } when the layer has left the document:
//     'ended'    the video played to its end and the ending ran
//     'skipped'  Skip intro, Escape, or Enter on the focused button; the same ending, faster
//     'failed'   a media error, or no playback within intro.giveUpSec: the layer leaves at once
// model: { intro (config.intro), muted, reducedMotion, ending ('crossfade' | 'blue'), video (from
//   preloadIntro, or null), onRunLead (once, intro.runLeadSec before the end or at a skip, so the
//   dive begins under the video), onPlaying (once, when playback begins: the music goes silent) }
// options: { doc, now, frame, cancelFrame, setTimer } for the tests.
// The rules (what shows when, how it ends) are src/game/intro.js; this file only draws.
import { INTRO_COPY } from './copy.js';
import { introTimeline, endingTiming } from '../game/intro.js';

export function preloadIntro(intro, { doc = document } = {}) {
  const video = doc.createElement('video');
  video.className = 'intro__video';
  video.setAttribute('preload', 'auto');
  video.setAttribute('playsinline', '');
  video.setAttribute('disablepictureinpicture', '');
  video.setAttribute('poster', intro.poster);
  video.setAttribute('src', intro.src);
  video.load();
  return video;
}

export function playIntro(
  root,
  { intro, muted = false, reducedMotion = false, ending = intro.ending, video = null, onRunLead = () => {}, onPlaying = () => {} },
  {
    doc = document,
    now = () => performance.now(),
    frame = (fn) => requestAnimationFrame(fn),
    cancelFrame = (id) => cancelAnimationFrame(id),
    setTimer = setTimeout,
  } = {},
) {
  const layer = doc.createElement('div');
  layer.className = 'intro';
  layer.setAttribute('aria-label', INTRO_COPY.label);
  layer.style.setProperty('--intro-in-ms', `${reducedMotion ? 0 : intro.fadeInMs}ms`);
  layer.innerHTML = `
    <div class="intro__plate" aria-hidden="true"></div>
    <div class="intro__ring" role="status" hidden></div>
    <button type="button" class="intro__play" hidden></button>
    <button type="button" class="intro__skip is-waiting"></button>`;
  const element = video ?? preloadIntro(intro, { doc });
  element.classList.add('intro__video');
  element.muted = muted;
  layer.prepend(element);
  const ring = layer.querySelector('.intro__ring');
  const playButton = layer.querySelector('.intro__play');
  const skipButton = layer.querySelector('.intro__skip');
  ring.setAttribute('aria-label', INTRO_COPY.loading);
  playButton.textContent = INTRO_COPY.play;
  skipButton.textContent = INTRO_COPY.skip;
  root.append(layer);

  let gameMuted = muted;
  let playing = false;
  let playingTold = false;
  let runLeadFired = false;
  let resolved = false;
  let frameId = null;
  // Wall time since the opening, hidden time excluded (the give-up clock pauses with the tab).
  const openedAt = now();
  let hiddenAt = null;
  let hiddenTotal = 0;
  const openSec = () => (now() - openedAt - hiddenTotal - (hiddenAt === null ? 0 : now() - hiddenAt)) / 1000;

  let resolveDone;
  const done = new Promise((resolve) => {
    resolveDone = resolve;
  });

  const later = (fn, ms) => setTimer(fn, ms);

  function fireRunLead() {
    if (runLeadFired) return;
    runLeadFired = true;
    onRunLead();
  }

  // play() with the game's sound setting; a refusal retries muted; a second refusal shows the
  // Play button (spec 4.3). A load failure rejects too, after 'error' has already finished the
  // layer, so a resolved layer ignores the rejection.
  function attemptPlay(withSound) {
    element.muted = withSound ? gameMuted : true;
    const attempt = element.play();
    Promise.resolve(attempt).catch(() => {
      if (resolved) return;
      if (withSound && !gameMuted) {
        attemptPlay(false);
        return;
      }
      playButton.hidden = false;
      playButton.focus();
    });
  }

  function tick() {
    frameId = null;
    if (resolved) return;
    const duration = Number.isFinite(element.duration) ? element.duration : null;
    const show = introTimeline({ videoSec: element.currentTime, openSec: openSec(), playing, duration }, intro, reducedMotion);
    skipButton.classList.toggle('is-waiting', !show.skip);
    ring.hidden = !show.ring;
    if (show.giveUp) {
      finish('failed');
      return;
    }
    if (show.runLead) fireRunLead();
    frameId = frame(tick);
  }

  // The ending (spec 4.5, endingTiming): the layer leaves, then done resolves.
  function finish(outcome) {
    if (resolved) return;
    resolved = true;
    if (frameId !== null) cancelFrame(frameId);
    for (const [target, type, fn] of listeners) target.removeEventListener(type, fn);
    const leave = () => {
      layer.remove();
      resolveDone({ outcome });
    };
    if (outcome === 'failed') {
      element.pause();
      leave();
      return;
    }
    fireRunLead();
    element.pause();
    const timing = endingTiming(intro, { reducedMotion, skipped: outcome === 'skipped', ending });
    if (timing.kind === 'cut') {
      leave();
      return;
    }
    if (timing.bubbles > 0) riseBubbles(timing.bubbles);
    if (timing.kind === 'blue') {
      layer.style.setProperty('--intro-out-ms', `${timing.outMs}ms`);
      layer.style.setProperty('--intro-lift-ms', `${timing.liftMs}ms`);
      layer.classList.add('is-blue-in');
      later(() => {
        layer.classList.add('is-blue-out');
        later(leave, timing.liftMs);
      }, timing.outMs);
      return;
    }
    layer.style.setProperty('--intro-out-ms', `${timing.outMs}ms`);
    layer.classList.add('is-out');
    later(leave, timing.outMs);
  }

  // A burst of bubbles across the whole screen, in its own layer so it outlives the video's fade.
  function riseBubbles(count) {
    const bubbles = doc.createElement('div');
    bubbles.className = 'intro-bubbles';
    bubbles.setAttribute('aria-hidden', 'true');
    for (let i = 0; i < count; i += 1) {
      const bubble = doc.createElement('span');
      bubble.className = 'intro-bubbles__bubble';
      bubble.style.setProperty('--x', `${(i + 0.5) / count * 100 + (Math.random() - 0.5) * 4}%`);
      bubble.style.setProperty('--size', `${10 + Math.random() * 26}px`);
      bubble.style.setProperty('--rise-ms', `${intro.bubbles.riseMs}ms`);
      bubble.style.setProperty('--delay', `${Math.random() * intro.bubbles.maxDelayMs}ms`);
      bubbles.append(bubble);
    }
    root.append(bubbles);
    later(() => bubbles.remove(), intro.bubbles.riseMs + intro.bubbles.maxDelayMs);
  }

  const listeners = [
    [element, 'playing', () => {
      playing = true;
      if (!playingTold) {
        playingTold = true;
        onPlaying();
      }
    }],
    [element, 'ended', () => finish('ended')],
    [element, 'error', () => finish('failed')],
    [element, 'contextmenu', (event) => event.preventDefault()],
    [skipButton, 'click', () => finish('skipped')],
    // Space is the fire key: it never presses Skip (a focused button would click on Space).
    [skipButton, 'keydown', (event) => {
      if (event.code === 'Space') event.preventDefault();
    }],
    [layer, 'keydown', (event) => {
      if (event.code === 'Space') event.preventDefault();
    }],
    [playButton, 'click', () => {
      playButton.hidden = true;
      attemptPlay(true);
    }],
    [doc, 'keydown', (event) => {
      if (event.code === 'Escape') {
        event.preventDefault();
        // The key must not reach the game's Escape handler on window: under reduced motion the
        // skip is a synchronous cut, the flow is already playing when window sees the key, and
        // the Pause card would open on the first frame of the dive. The music's gesture listener
        // on window is in the capture phase, which already ran, so it still hears the key.
        event.stopPropagation();
        finish('skipped');
      }
    }],
    [doc, 'visibilitychange', () => {
      if (doc.visibilityState === 'hidden') {
        if (hiddenAt === null) hiddenAt = now();
        element.pause();
      } else if (hiddenAt !== null) {
        hiddenTotal += now() - hiddenAt;
        hiddenAt = null;
        if (playButton.hidden) attemptPlay(true);
      }
    }],
  ];
  for (const [target, type, fn] of listeners) target.addEventListener(type, fn);

  frameId = frame(() => {
    layer.classList.add('is-in');
    tick();
  });
  attemptPlay(true);

  return {
    done,
    // The sound button and M (Plan 2b, the dial since Plan 4i) mute the video on No sound.
    setMuted(next) {
      gameMuted = next;
      element.muted = next;
    },
  };
}
