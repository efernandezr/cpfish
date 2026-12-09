import { createWatchGuard } from './watch-guard.js';
import { VIDEO_COPY, teamVideoLabel } from './copy.js';

// A team video over the frozen tank. Rules (spec 4.4): no seek bar, no speed
// control, pause when the tab is hidden, and it only counts when played to the end.
export function openVideoModal({ root, src, title, transition = null, doc = document, setTimer = setTimeout }) {
  return new Promise((resolve) => {
    const guard = createWatchGuard();
    const modal = doc.createElement('div');
    modal.className = 'video-modal';
    modal.setAttribute('role', 'dialog');
    modal.setAttribute('aria-modal', 'true');
    modal.setAttribute('aria-label', teamVideoLabel(title));
    modal.innerHTML = `
      <div class="video-modal__panel">
        <h2 class="video-modal__title"></h2>
        <video class="video-modal__video" playsinline preload="auto" disablepictureinpicture
          controlslist="nodownload noplaybackrate"></video>
        <div class="video-modal__bar">
          <button type="button" data-action="toggle">${VIDEO_COPY.pause}</button>
          <button type="button" data-action="mute">${VIDEO_COPY.mute}</button>
          <input type="range" data-action="volume" min="0" max="1" step="0.05" value="1"
            aria-label="${VIDEO_COPY.volume}" />
          <span class="video-modal__status" aria-live="polite"></span>
          <button type="button" data-action="retry" hidden>${VIDEO_COPY.retry}</button>
          <button type="button" data-action="close">${VIDEO_COPY.close}</button>
        </div>
      </div>`;
    modal.querySelector('.video-modal__title').textContent = title;

    if (transition) {
      modal.style.setProperty('--modal-in-ms', `${transition.inMs}ms`);
      modal.style.setProperty('--modal-out-ms', `${transition.outMs}ms`);
      modal.style.setProperty('--modal-start-scale', String(transition.startScale));
      modal.classList.add('is-entering');
    }

    const video = modal.querySelector('video');
    const toggle = modal.querySelector('[data-action="toggle"]');
    const mute = modal.querySelector('[data-action="mute"]');
    const volume = modal.querySelector('[data-action="volume"]');
    const retry = modal.querySelector('[data-action="retry"]');
    const close = modal.querySelector('[data-action="close"]');
    const status = modal.querySelector('.video-modal__status');
    const setStatus = (text) => {
      status.textContent = text;
    };

    function play() {
      const attempt = video.play();
      if (attempt && typeof attempt.catch === 'function') {
        attempt.catch((error) => {
          // A load failure already fires 'error' (sets the failed message and shows retry) before
          // rejecting here with NotSupportedError; leave that message alone. Only an autoplay
          // block (NotAllowedError) needs a status of its own, plus putting the toggle back to
          // "Play" since no 'play' event ever fired to do that itself.
          if (error?.name !== 'NotAllowedError') return;
          toggle.textContent = VIDEO_COPY.play;
          setStatus(VIDEO_COPY.pressPlay);
        });
      }
    }

    const listeners = [
      [video, 'play', () => {
        toggle.textContent = VIDEO_COPY.pause;
      }],
      [video, 'pause', () => {
        toggle.textContent = VIDEO_COPY.play;
      }],
      [video, 'playing', () => setStatus('')],
      [video, 'waiting', () => setStatus(VIDEO_COPY.loading)],
      [video, 'timeupdate', () => guard.onTimeUpdate(video.currentTime)],
      [video, 'seeking', () => {
        const snap = guard.onSeeking(video.currentTime);
        if (snap !== null) video.currentTime = snap;
      }],
      [video, 'ratechange', () => {
        if (video.playbackRate !== 1) video.playbackRate = 1;
      }],
      [video, 'error', () => {
        setStatus(VIDEO_COPY.failed);
        retry.hidden = false;
      }],
      // Chrome's native video context menu offers Loop (which stops 'ended' from firing, so a
      // watched piece would never count) plus Show all controls and Save video as; block it.
      [video, 'contextmenu', (event) => event.preventDefault()],
      [video, 'ended', () => {
        if (guard.isFullyWatched(video.duration)) {
          finish('ended');
          return;
        }
        setStatus(VIDEO_COPY.keepWatching);
        video.currentTime = guard.maxWatched;
        play();
      }],
      [toggle, 'click', () => {
        if (video.paused) play();
        else video.pause();
      }],
      [mute, 'click', () => {
        video.muted = !video.muted;
        mute.textContent = video.muted ? VIDEO_COPY.unmute : VIDEO_COPY.mute;
      }],
      [volume, 'input', () => {
        video.volume = Number(volume.value);
      }],
      [retry, 'click', () => {
        retry.hidden = true;
        setStatus(VIDEO_COPY.loading);
        video.load();
        play();
      }],
      [close, 'click', () => finish('closed')],
      [doc, 'visibilitychange', () => {
        // Guard with isConnected: once this modal is gone, its own listener
        // removal in finish() usually covers it, but a modal that was pulled
        // out of the DOM some other way must not still pause playback.
        if (doc.visibilityState === 'hidden' && modal.isConnected) video.pause();
      }],
    ];
    for (const [target, type, fn] of listeners) target.addEventListener(type, fn);

    function finish(result) {
      for (const [target, type, fn] of listeners) target.removeEventListener(type, fn);
      video.pause();
      video.removeAttribute('src');
      video.load();
      const done = () => {
        modal.remove();
        resolve(result);
      };
      if (transition && transition.outMs > 0) {
        modal.classList.add('is-leaving');
        setTimer(done, transition.outMs);
      } else {
        done();
      }
    }

    root.append(modal);
    if (transition) {
      void modal.offsetWidth;
      modal.classList.remove('is-entering');
    }
    video.src = src;
    play();
    toggle.focus();
  });
}
