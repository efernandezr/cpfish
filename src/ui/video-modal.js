import { createWatchGuard } from './watch-guard.js';
import { VIDEO_COPY, teamVideoLabel } from './copy.js';
import { config } from '../../shared/config.js';

const PIECE_PATH = 'M4 8h5a3 3 0 1 1 6 0h5v5a3 3 0 1 1 0 6v5h-5a3 3 0 1 0-6 0H4v-5a3 3 0 1 0 0-6z';
const CONFETTI_FIXED = ['#fce500', '#ffaa00', '#ffffff'];

// A stable spread (a small linear congruential sequence, no Math.random), as the End card does.
function confettiStyles(count, color) {
  const colors = [color, ...CONFETTI_FIXED];
  let seed = 11;
  const next = () => {
    seed = (seed * 48271) % 2147483647;
    return seed / 2147483647;
  };
  const styles = [];
  for (let i = 0; i < count; i += 1) {
    const left = (next() * 100).toFixed(1);
    const width = 6 + Math.round(next() * 6);
    const height = 9 + Math.round(next() * 8);
    const duration = (1.4 + next() * 1.0).toFixed(2);
    const delay = (next() * 0.4).toFixed(2);
    const round = next() < 0.25;
    styles.push(`left:${left}%;width:${width}px;height:${height}px;border-radius:${round ? '50%' : '2px'};background:${colors[i % colors.length]};animation-duration:${duration}s;animation-delay:${delay}s`);
  }
  return styles;
}

// A team video over the frozen tank. Rules (spec 4.4): no seek bar, no speed
// control, pause when the tab is hidden, and it only counts when played to the end.
export function openVideoModal({
  root,
  src,
  title,
  transition = null,
  color = '#ffaa00',
  reducedMotion = false,
  celebration = config.videoModal,
  doc = document,
  setTimer = setTimeout,
}) {
  return new Promise((resolve) => {
    const guard = createWatchGuard();
    const modal = doc.createElement('div');
    modal.className = 'video-modal';
    modal.setAttribute('role', 'dialog');
    modal.setAttribute('aria-modal', 'true');
    modal.setAttribute('aria-label', teamVideoLabel(title));
    modal.innerHTML = `
      <div class="video-modal__panel">
        <h2 class="video-modal__title" lang="en"></h2>
        <video class="video-modal__video" playsinline preload="auto" disablepictureinpicture
          controlslist="nodownload noplaybackrate"></video>
        <div class="video-modal__progress">
          <div class="video-modal__track" role="progressbar" aria-label="${VIDEO_COPY.progress}"
            aria-valuemin="0" aria-valuemax="1" aria-valuenow="0">
            <div class="video-modal__fill" style="width:0%"></div>
          </div>
          <svg class="video-modal__piece" width="30" height="30" viewBox="0 0 28 28" aria-hidden="true">
            <path d="${PIECE_PATH}" fill="rgba(4,20,31,0.6)" stroke="currentColor" stroke-width="2" stroke-linejoin="round" />
          </svg>
          <span class="video-modal__reward"></span>
        </div>
        <div class="video-modal__bar">
          <button type="button" data-action="toggle">${VIDEO_COPY.pause}</button>
          <button type="button" data-action="mute">${VIDEO_COPY.mute}</button>
          <input type="range" data-action="volume" min="0" max="1" step="0.05" value="1"
            aria-label="${VIDEO_COPY.volume}" />
          <span class="video-modal__timeleft"></span>
          <span class="video-modal__status" aria-live="polite"></span>
          <button type="button" data-action="retry" hidden>${VIDEO_COPY.retry}</button>
          <button type="button" data-action="close">${VIDEO_COPY.close}</button>
        </div>
        <div class="video-modal__confetti" aria-hidden="true"></div>
      </div>`;
    modal.querySelector('.video-modal__title').textContent = title;
    // The team videos stay in English (spec decision 8); in another language one line under the
    // title says so.
    if (VIDEO_COPY.inEnglish) {
      const english = doc.createElement('p');
      english.className = 'video-modal__english';
      english.textContent = VIDEO_COPY.inEnglish;
      modal.querySelector('.video-modal__title').after(english);
    }
    modal.style.setProperty('--team-color', color);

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
    const track = modal.querySelector('.video-modal__track');
    const fill = modal.querySelector('.video-modal__fill');
    const reward = modal.querySelector('.video-modal__reward');
    const timeLeft = modal.querySelector('.video-modal__timeleft');
    const confetti = modal.querySelector('.video-modal__confetti');
    reward.textContent = VIDEO_COPY.reward(config.scoring.video);
    let celebrating = false;

    // The bar shows only what the guard earned, so a snap-back never shows progress.
    function updateProgress() {
      if (celebrating) return;
      const duration = video.duration;
      if (!Number.isFinite(duration) || duration <= 0) {
        fill.style.width = '0%';
        timeLeft.textContent = '';
        return;
      }
      const watched = Math.min(guard.maxWatched, duration);
      const left = VIDEO_COPY.timeLeft(duration - watched);
      fill.style.width = `${(watched / duration) * 100}%`;
      track.setAttribute('aria-valuemax', String(Math.round(duration)));
      track.setAttribute('aria-valuenow', String(Math.round(watched)));
      track.setAttribute('aria-valuetext', left);
      timeLeft.textContent = left;
    }

    function celebrate() {
      if (celebrating) return;
      celebrating = true;
      modal.classList.add('is-celebrating');
      fill.style.width = '100%';
      reward.textContent = VIDEO_COPY.found(config.scoring.video);
      timeLeft.textContent = VIDEO_COPY.watched;
      track.setAttribute('aria-valuenow', track.getAttribute('aria-valuemax'));
      track.setAttribute('aria-valuetext', VIDEO_COPY.watched);
      if (doc.activeElement === toggle) close.focus();
      toggle.disabled = true;
      status.classList.add('is-visually-hidden');
      setStatus(VIDEO_COPY.found(config.scoring.video));
      if (!reducedMotion) {
        for (const style of confettiStyles(celebration.confettiCount, color)) {
          const piece = doc.createElement('span');
          piece.setAttribute('style', style);
          confetti.append(piece);
        }
      }
      setTimer(() => finish('ended'), reducedMotion ? celebration.celebrateReducedMs : celebration.celebrateMs);
    }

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
      [video, 'timeupdate', () => {
        guard.onTimeUpdate(video.currentTime);
        updateProgress();
      }],
      [video, 'loadedmetadata', updateProgress],
      [video, 'durationchange', updateProgress],
      [video, 'seeking', () => {
        const snap = guard.onSeeking(video.currentTime);
        if (snap !== null) video.currentTime = snap;
      }],
      [video, 'ratechange', () => {
        if (video.playbackRate !== 1) video.playbackRate = 1;
      }],
      [video, 'error', () => {
        if (celebrating) return;
        setStatus(VIDEO_COPY.failed);
        retry.hidden = false;
      }],
      // Chrome's native video context menu offers Loop (which stops 'ended' from firing, so a
      // watched piece would never count) plus Show all controls and Save video as; block it.
      [video, 'contextmenu', (event) => event.preventDefault()],
      [video, 'ended', () => {
        if (guard.isFullyWatched(video.duration)) {
          celebrate();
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
      [close, 'click', () => finish(celebrating ? 'ended' : 'closed')],
      [doc, 'visibilitychange', () => {
        // Guard with isConnected: once this modal is gone, its own listener
        // removal in finish() usually covers it, but a modal that was pulled
        // out of the DOM some other way must not still pause playback.
        if (doc.visibilityState === 'hidden' && modal.isConnected) video.pause();
      }],
    ];
    for (const [target, type, fn] of listeners) target.addEventListener(type, fn);

    let finished = false;
    function finish(result) {
      if (finished) return;
      finished = true;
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
