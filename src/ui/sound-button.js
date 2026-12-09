import { SOUND_COPY, soundButtonLabel } from './copy.js';
import { nextMode, readMode, writeMode } from '../game/sound-mode.js';

// The sound button, the dial (Plan 4i spec 3.4, from Plan 2b's mute button): a round button at the
// top right, over every other layer of the UI, so it is there on the title, in the tank, during a
// video or a card and on the End card. One click moves to the next mode (song, jingle in the season, water, off);
// cycle() does the same for the M key. data-mode carries the mode for the styles (one of three
// icons shows, the ring takes the mode's colour). On every change a chip to the left names the
// mode for audio.chipMs, and a live region reads it to screen readers. The choice is kept in
// localStorage (src/game/sound-mode.js, which also migrates the Plan 2b mute key); a browser that
// refuses storage just forgets it.
const ICONS = {
  song: '<svg class="sound-button__icon sound-button__icon--song" viewBox="0 0 24 24" aria-hidden="true" focusable="false" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M9 18V5l12-2v13"/><circle cx="6" cy="18" r="3"/><circle cx="18" cy="16" r="3"/></svg>',
  jingle:
    '<svg class="sound-button__icon sound-button__icon--jingle" viewBox="0 0 24 24" aria-hidden="true" focusable="false" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M6 17c1-2 1-4 1-7a5 5 0 0 1 10 0c0 3 0 5 1 7z"/><path d="M4 17h16"/><path d="M10 20.5a2 2 0 0 0 4 0"/></svg>',
  water:
    '<svg class="sound-button__icon sound-button__icon--water" viewBox="0 0 24 24" aria-hidden="true" focusable="false" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"><path d="M2 8c2-2 4-2 6 0s4 2 6 0 4-2 6 0"/><path d="M2 13c2-2 4-2 6 0s4 2 6 0 4-2 6 0"/><path d="M2 18c2-2 4-2 6 0s4 2 6 0 4-2 6 0"/></svg>',
  off: '<svg class="sound-button__icon sound-button__icon--off" viewBox="0 0 24 24" aria-hidden="true" focusable="false" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M11 5 6 9H3v6h3l5 4z"/><path d="M16 9l5 5M21 9l-5 5"/></svg>',
};

function browserStorage() {
  try {
    return globalThis.localStorage ?? null;
  } catch {
    return null;
  }
}

export function createSoundButton(
  root,
  { audio, onChange = () => {}, storage = browserStorage(), doc = document, setTimer = (fn, ms) => setTimeout(fn, ms), clearTimer = (id) => clearTimeout(id) },
) {
  const wrap = doc.createElement('div');
  wrap.className = 'sound';
  wrap.innerHTML = `
    <span class="sound__chip" aria-hidden="true"></span>
    <button type="button" class="sound-button">${ICONS.song}${ICONS.jingle}${ICONS.water}${ICONS.off}</button>
    <span class="sound__live" role="status" aria-live="polite"></span>`;
  const chip = wrap.querySelector('.sound__chip');
  const button = wrap.querySelector('.sound-button');
  const live = wrap.querySelector('.sound__live');
  button.title = SOUND_COPY.title;
  root.append(wrap);

  let mode = readMode(storage, audio);
  let chipTimer = null;

  function show() {
    button.dataset.mode = mode;
    button.setAttribute('aria-label', soundButtonLabel(mode));
  }
  show();

  function announce() {
    const name = SOUND_COPY.names[mode];
    chip.textContent = name;
    chip.classList.add('is-shown');
    live.textContent = name;
    clearTimer(chipTimer);
    chipTimer = setTimer(() => chip.classList.remove('is-shown'), audio.chipMs);
  }

  function setMode(next) {
    mode = next;
    show();
    announce();
    writeMode(storage, audio, mode);
    onChange(mode);
  }

  const cycle = () => setMode(nextMode(mode, audio));

  button.addEventListener('click', (event) => {
    cycle();
    // A mouse click must not leave focus here, or the next Space (fire) would click it again.
    if (event.detail > 0) button.blur();
  });

  return {
    element: button,
    mode: () => mode,
    setMode,
    cycle,
    dispose: () => {
      clearTimer(chipTimer);
      wrap.remove();
    },
  };
}
