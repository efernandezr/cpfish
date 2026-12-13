import { SOUND_COPY, soundButtonLabel, soundButtonTitle } from './copy.js';
import { nextMode, readMode, writeMode } from '../game/sound-mode.js';
import { ensureCorner } from './corner.js';

// The sound button, the now playing pill (the Plan 4i dial, redrawn on 2026-12-11 so players notice
// it and know what it does): a pill at the top right, over every other layer of the UI, so it is
// there on the title, in the tank, during a video or a card and on the End card. It shows four
// equalizer bars in the mode's colour, the mode's name and an M key cap. One click moves to the
// next mode (song, jingle in the season, water, off); cycle() does the same for the M key; the
// hover hint names the next mode. The bars move only while the sound really plays (isPlaying,
// asked every audio.playingPollMs; the browser may hold the sound until the first gesture), and
// lie flat on off. On narrow screens the pill folds to a round button with the bars, and the chip
// to its left names the new mode for audio.chipMs instead. A live region reads every change to
// screen readers. On a browser's first visit a tag under the pill points at it for audio.nudgeMs or
// until the first change; audio.nudgeKey marks it seen. The choice is kept in localStorage
// (src/game/sound-mode.js, which also migrates the Plan 2b mute key); a browser that refuses
// storage just forgets it. relabel() redraws the words in the language in force, mode and nudge
// kept (a language change, Task 11b).

function browserStorage() {
  try {
    return globalThis.localStorage ?? null;
  } catch {
    return null;
  }
}

function nudgeSeen(storage, key) {
  try {
    if (storage?.getItem(key) != null) return true;
    storage?.setItem(key, '1');
  } catch {
    // Storage refused: the nudge shows on this visit and may show again on the next.
  }
  return false;
}

export function createSoundButton(
  root,
  {
    audio,
    onChange = () => {},
    isPlaying = () => true,
    storage = browserStorage(),
    doc = document,
    setTimer = (fn, ms) => setTimeout(fn, ms),
    clearTimer = (id) => clearTimeout(id),
    setEvery = (fn, ms) => setInterval(fn, ms),
    clearEvery = (id) => clearInterval(id),
  },
) {
  const wrap = doc.createElement('div');
  wrap.className = 'sound';
  wrap.innerHTML = `
    <span class="sound__chip" aria-hidden="true"></span>
    <button type="button" class="sound-button">
      <span class="sound-button__eq" aria-hidden="true"><i></i><i></i><i></i><i></i></span>
      <span class="sound-button__name" aria-hidden="true"></span>
      <span class="sound-button__key" aria-hidden="true">M</span>
    </button>
    <span class="sound__nudge" aria-hidden="true"></span>
    <span class="sound__live" role="status" aria-live="polite"></span>`;
  const chip = wrap.querySelector('.sound__chip');
  const button = wrap.querySelector('.sound-button');
  const name = wrap.querySelector('.sound-button__name');
  const nudge = wrap.querySelector('.sound__nudge');
  const live = wrap.querySelector('.sound__live');
  nudge.textContent = SOUND_COPY.nudge;
  ensureCorner(root, doc).append(wrap);

  let mode = readMode(storage, audio);
  let chipTimer = null;
  let nudgeTimer = null;

  function showPlaying() {
    button.classList.toggle('is-playing', mode !== 'off' && Boolean(isPlaying()));
  }

  function show() {
    button.dataset.mode = mode;
    button.setAttribute('aria-label', soundButtonLabel(mode));
    button.title = soundButtonTitle(nextMode(mode, audio));
    name.textContent = SOUND_COPY.names[mode];
    showPlaying();
  }
  show();
  const poll = setEvery(showPlaying, audio.playingPollMs);

  function hideNudge() {
    clearTimer(nudgeTimer);
    nudgeTimer = null;
    nudge.classList.remove('is-shown');
  }

  if (!nudgeSeen(storage, audio.nudgeKey)) {
    nudge.classList.add('is-shown');
    nudgeTimer = setTimer(hideNudge, audio.nudgeMs);
  }

  function announce() {
    const label = SOUND_COPY.names[mode];
    chip.textContent = label;
    chip.classList.add('is-shown');
    live.textContent = label;
    clearTimer(chipTimer);
    chipTimer = setTimer(() => chip.classList.remove('is-shown'), audio.chipMs);
  }

  function setMode(next) {
    mode = next;
    // The new mode's source answers isPlaying() once onChange has switched it.
    onChange(mode);
    show();
    announce();
    hideNudge();
    writeMode(storage, audio, mode);
  }

  const cycle = () => setMode(nextMode(mode, audio));

  button.addEventListener('click', (event) => {
    cycle();
    // A mouse click must not leave focus here, or the next Space (fire) would click it again.
    if (event.detail > 0) button.blur();
  });

  return {
    element: button,
    relabel() {
      nudge.textContent = SOUND_COPY.nudge;
      show();
      if (chip.classList.contains('is-shown')) chip.textContent = SOUND_COPY.names[mode];
    },
    mode: () => mode,
    setMode,
    cycle,
    dispose: () => {
      clearTimer(chipTimer);
      clearTimer(nudgeTimer);
      clearEvery(poll);
      wrap.remove();
    },
  };
}
