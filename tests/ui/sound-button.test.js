// @vitest-environment jsdom
import { describe, it, expect, beforeEach, afterEach } from 'vitest';
import { config } from '../../shared/config.js';
import { createSoundButton } from '../../src/ui/sound-button.js';
import { withSeason } from '../../src/game/season.js';
import { SOUND_COPY, soundButtonLabel, soundButtonTitle } from '../../src/ui/copy.js';
import { setLanguage, DICTIONARIES } from '../../src/ui/lang/index.js';

const audio = config.audio;

function memoryStorage(initial = {}) {
  const items = new Map(Object.entries(initial));
  return {
    getItem: (key) => items.get(key) ?? null,
    setItem: (key, value) => items.set(key, value),
    removeItem: (key) => items.delete(key),
    items,
  };
}

let root;
let changes;
let timers;
let polls;

beforeEach(() => {
  root = document.createElement('div');
  document.body.append(root);
  changes = [];
  timers = [];
  polls = [];
});

// A browser that has already seen the first-visit nudge, so the only timer is the chip's.
const seen = (initial = {}) => memoryStorage({ [audio.nudgeKey]: '1', ...initial });

afterEach(() => root.remove());

const make = (storage, options = {}) =>
  createSoundButton(root, {
    audio,
    storage,
    setEvery: (fn, ms) => {
      polls.push({ fn, ms });
      return polls.length;
    },
    clearEvery: (id) => {
      if (id) polls[id - 1].cleared = true;
    },
    ...options,
    onChange: (mode) => changes.push(mode),
    setTimer: (fn, ms) => {
      timers.push({ fn, ms });
      return timers.length;
    },
    clearTimer: (id) => {
      if (id) timers[id - 1].cleared = true;
    },
  });
const button = () => root.querySelector('.sound-button');
const chip = () => root.querySelector('.sound__chip');
const live = () => root.querySelector('.sound__live');
const name = () => root.querySelector('.sound-button__name');
const nudge = () => root.querySelector('.sound__nudge');

describe('createSoundButton', () => {
  it('is one labelled pill on the song by default: bars, the mode name, the M key, a hidden chip', () => {
    const dial = make(seen());
    expect(root.querySelectorAll('button.sound-button')).toHaveLength(1);
    expect(dial.mode()).toBe('song');
    expect(button().dataset.mode).toBe('song');
    expect(button().getAttribute('aria-label')).toBe(soundButtonLabel('song'));
    expect(button().title).toBe(soundButtonTitle('water'));
    expect(button().querySelectorAll('.sound-button__eq i')).toHaveLength(4);
    expect(name().textContent).toBe(SOUND_COPY.names.song);
    expect(button().querySelector('.sound-button__key').textContent).toBe('M');
    expect(chip().classList.contains('is-shown')).toBe(false);
    expect(live().getAttribute('role')).toBe('status');
    expect(changes).toEqual([]);
  });

  it('renames the pill and its next-mode hint on every change', () => {
    const dial = make(seen());
    dial.cycle();
    expect(name().textContent).toBe(SOUND_COPY.names.water);
    expect(button().title).toBe(soundButtonTitle('off'));
    dial.cycle();
    expect(name().textContent).toBe(SOUND_COPY.names.off);
    expect(button().title).toBe(soundButtonTitle('song'));
  });

  it('moves the bars only while sound really plays, checked every playingPollMs', () => {
    let playing = false;
    const dial = make(seen(), { isPlaying: () => playing });
    expect(polls).toHaveLength(1);
    expect(polls[0].ms).toBe(audio.playingPollMs);
    expect(button().classList.contains('is-playing')).toBe(false);
    playing = true;
    polls[0].fn();
    expect(button().classList.contains('is-playing')).toBe(true);
    // Off never dances, whatever the sound reports.
    dial.setMode('off');
    expect(button().classList.contains('is-playing')).toBe(false);
    dial.setMode('song');
    expect(button().classList.contains('is-playing')).toBe(true);
    playing = false;
    polls[0].fn();
    expect(button().classList.contains('is-playing')).toBe(false);
  });

  it('shows the first-visit nudge once per browser, for nudgeMs or until the first change', () => {
    const storage = memoryStorage();
    const dial = make(storage);
    expect(nudge().textContent).toBe(SOUND_COPY.nudge);
    expect(nudge().classList.contains('is-shown')).toBe(true);
    expect(storage.items.get(audio.nudgeKey)).toBe('1');
    expect(timers[0].ms).toBe(audio.nudgeMs);
    timers[0].fn();
    expect(nudge().classList.contains('is-shown')).toBe(false);
    dial.dispose();

    make(storage);
    expect(nudge().classList.contains('is-shown')).toBe(false);
    root.replaceChildren();

    const other = make(memoryStorage());
    other.cycle();
    expect(nudge().classList.contains('is-shown')).toBe(false);
  });

  it('reads the stored mode, and the Plan 2b mute key as off', () => {
    expect(make(seen({ [audio.storageKey]: 'water' })).mode()).toBe('water');
    root.replaceChildren();
    const storage = seen({ [audio.legacyMuteKey]: '1' });
    const dial = make(storage);
    expect(dial.mode()).toBe('off');
    expect(button().dataset.mode).toBe('off');
    expect(storage.items.has(audio.legacyMuteKey)).toBe(false);
    expect(changes).toEqual([]);
  });

  it('moves to the next mode on a click and on cycle(), round the dial, storing and reporting each', () => {
    const storage = seen();
    const dial = make(storage);
    button().click();
    expect(dial.mode()).toBe('water');
    expect(button().dataset.mode).toBe('water');
    expect(button().getAttribute('aria-label')).toBe(soundButtonLabel('water'));
    expect(storage.items.get(audio.storageKey)).toBe('water');
    dial.cycle();
    expect(dial.mode()).toBe('off');
    dial.cycle();
    expect(dial.mode()).toBe('song');
    expect(changes).toEqual(['water', 'off', 'song']);
  });

  it('names the new mode on the chip for chipMs and in the live region', () => {
    make(seen());
    button().click();
    expect(chip().textContent).toBe(SOUND_COPY.names.water);
    expect(chip().classList.contains('is-shown')).toBe(true);
    expect(live().textContent).toBe(SOUND_COPY.names.water);
    expect(timers.at(-1).ms).toBe(audio.chipMs);
    // A second change before the chip is gone restarts its clock.
    button().click();
    expect(timers[0].cleared).toBe(true);
    expect(chip().textContent).toBe(SOUND_COPY.names.off);
    timers.at(-1).fn();
    expect(chip().classList.contains('is-shown')).toBe(false);
  });

  it('sets a mode directly', () => {
    const dial = make(seen());
    dial.setMode('off');
    expect(dial.mode()).toBe('off');
    expect(changes).toEqual(['off']);
  });

  it('gives focus back after a mouse click, so Space keeps firing in the tank', () => {
    make(seen());
    button().focus();
    button().dispatchEvent(new MouseEvent('click', { bubbles: true, detail: 1 }));
    expect(document.activeElement).not.toBe(button());
  });

  it('keeps working when the browser refuses storage, and with no storage at all', () => {
    const refusing = {
      getItem() {
        throw new Error('SecurityError');
      },
      setItem() {
        throw new Error('SecurityError');
      },
      removeItem() {
        throw new Error('SecurityError');
      },
    };
    const dial = make(refusing);
    expect(dial.mode()).toBe('song');
    expect(() => dial.cycle()).not.toThrow();
    expect(dial.mode()).toBe('water');
    root.replaceChildren();
    const bare = make(null);
    bare.cycle();
    expect(bare.mode()).toBe('water');
  });

  it('removes itself, its chip timer and its poll on dispose', () => {
    const dial = make(seen());
    dial.cycle();
    dial.dispose();
    expect(button()).toBeNull();
    expect(root.querySelector('.sound')).toBeNull();
    expect(timers[0].cleared).toBe(true);
    expect(polls[0].cleared).toBe(true);
  });

  it('cycles four modes in the season, naming Jingle Bells on the chip, even with no AudioContext', () => {
    const christmas = withSeason(config, 'christmas').audio;
    delete globalThis.AudioContext;
    const dial = createSoundButton(root, { audio: christmas, storage: seen(), onChange: (mode) => changes.push(mode), setTimer: () => 1, clearTimer: () => {}, setEvery: () => 1, clearEvery: () => {} });
    expect(dial.mode()).toBe('jingle');
    dial.cycle();
    dial.cycle();
    dial.cycle();
    dial.cycle();
    expect(changes).toEqual(['water', 'off', 'song', 'jingle']);
    expect(chip().textContent).toBe('Jingle Bells');
    expect(name().textContent).toBe('Jingle Bells');
    expect(button().dataset.mode).toBe('jingle');
  });
});

describe('createSoundButton, a language change', () => {
  afterEach(() => setLanguage('en'));

  it('redraws the name, the labels and the nudge, and keeps the mode', () => {
    const sound = make(memoryStorage());
    sound.cycle();
    const mode = sound.mode();
    setLanguage('es');
    sound.relabel();
    expect(sound.mode()).toBe(mode);
    expect(root.querySelector('.sound-button__name').textContent).toBe(SOUND_COPY.names[mode]);
    expect(SOUND_COPY.names.song).toBe(DICTIONARIES.es['sound.names.song']);
    expect(button().getAttribute('aria-label')).toBe(soundButtonLabel(mode));
    expect(root.querySelector('.sound__nudge').textContent).toBe(DICTIONARIES.es['sound.nudge']);
    expect(chip().textContent).toBe(SOUND_COPY.names[mode]);
  });
});
