// @vitest-environment jsdom
import { describe, it, expect, beforeEach, afterEach } from 'vitest';
import { config } from '../../shared/config.js';
import { createSoundButton } from '../../src/ui/sound-button.js';
import { withSeason } from '../../src/game/season.js';
import { SOUND_COPY, soundButtonLabel } from '../../src/ui/copy.js';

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

beforeEach(() => {
  root = document.createElement('div');
  document.body.append(root);
  changes = [];
  timers = [];
});

afterEach(() => root.remove());

const make = (storage) =>
  createSoundButton(root, {
    audio,
    storage,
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
const shownIcon = () => [...button().querySelectorAll('svg')].filter((svg) => svg.className.baseVal.includes('--')).map((svg) => svg.className.baseVal.split('--')[1]);

describe('createSoundButton', () => {
  it('is one labelled button on the song by default, with the four icons and a hidden chip', () => {
    const dial = make(memoryStorage());
    expect(root.querySelectorAll('button.sound-button')).toHaveLength(1);
    expect(dial.mode()).toBe('song');
    expect(button().dataset.mode).toBe('song');
    expect(button().getAttribute('aria-label')).toBe(soundButtonLabel('song'));
    expect(button().title).toBe(SOUND_COPY.title);
    expect(shownIcon()).toEqual(['song', 'jingle', 'water', 'off']);
    expect(chip().classList.contains('is-shown')).toBe(false);
    expect(live().getAttribute('role')).toBe('status');
    expect(changes).toEqual([]);
  });

  it('reads the stored mode, and the Plan 2b mute key as off', () => {
    expect(make(memoryStorage({ [audio.storageKey]: 'water' })).mode()).toBe('water');
    root.replaceChildren();
    const storage = memoryStorage({ [audio.legacyMuteKey]: '1' });
    const dial = make(storage);
    expect(dial.mode()).toBe('off');
    expect(button().dataset.mode).toBe('off');
    expect(storage.items.has(audio.legacyMuteKey)).toBe(false);
    expect(changes).toEqual([]);
  });

  it('moves to the next mode on a click and on cycle(), round the dial, storing and reporting each', () => {
    const storage = memoryStorage();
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
    make(memoryStorage());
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
    const dial = make(memoryStorage());
    dial.setMode('off');
    expect(dial.mode()).toBe('off');
    expect(changes).toEqual(['off']);
  });

  it('gives focus back after a mouse click, so Space keeps firing in the tank', () => {
    make(memoryStorage());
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

  it('removes itself and its chip timer on dispose', () => {
    const dial = make(memoryStorage());
    dial.cycle();
    dial.dispose();
    expect(button()).toBeNull();
    expect(root.querySelector('.sound')).toBeNull();
    expect(timers[0].cleared).toBe(true);
  });

  it('cycles four modes in the season, naming Jingle Bells on the chip, even with no AudioContext', () => {
    const christmas = withSeason(config, 'christmas').audio;
    delete globalThis.AudioContext;
    const dial = createSoundButton(root, { audio: christmas, storage: memoryStorage(), onChange: (mode) => changes.push(mode), setTimer: () => 1, clearTimer: () => {} });
    expect(dial.mode()).toBe('jingle');
    dial.cycle();
    dial.cycle();
    dial.cycle();
    dial.cycle();
    expect(changes).toEqual(['water', 'off', 'song', 'jingle']);
    expect(chip().textContent).toBe('Jingle Bells');
    expect(button().dataset.mode).toBe('jingle');
  });
});
