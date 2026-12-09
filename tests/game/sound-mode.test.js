import { describe, it, expect } from 'vitest';
import { config } from '../../shared/config.js';
import { withSeason } from '../../src/game/season.js';
import { nextMode, isSilent, readMode, writeMode } from '../../src/game/sound-mode.js';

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

describe('sound modes', () => {
  it('runs the dial song, water, off and back to song', () => {
    expect(audio.modes).toEqual(['song', 'water', 'off']);
    expect(audio.defaultMode).toBe('song');
    expect(nextMode('song', audio)).toBe('water');
    expect(nextMode('water', audio)).toBe('off');
    expect(nextMode('off', audio)).toBe('song');
    expect(nextMode('bogus', audio)).toBe('song');
  });

  it('only off is silent', () => {
    expect(isSilent('off')).toBe(true);
    expect(isSilent('song')).toBe(false);
    expect(isSilent('water')).toBe(false);
  });

  it('reads the stored mode, and the default when nothing is stored', () => {
    expect(readMode(memoryStorage(), audio)).toBe('song');
    expect(readMode(memoryStorage({ [audio.storageKey]: 'water' }), audio)).toBe('water');
    expect(readMode(memoryStorage({ [audio.storageKey]: 'loud' }), audio)).toBe('song');
    expect(readMode(null, audio)).toBe('song');
  });

  it('migrates the Plan 2b mute key once: "1" means off, anything else the default, and the key goes', () => {
    const muted = memoryStorage({ [audio.legacyMuteKey]: '1' });
    expect(readMode(muted, audio)).toBe('off');
    expect(muted.items.has(audio.legacyMuteKey)).toBe(false);
    const unmuted = memoryStorage({ [audio.legacyMuteKey]: '0' });
    expect(readMode(unmuted, audio)).toBe('song');
    expect(unmuted.items.has(audio.legacyMuteKey)).toBe(false);
  });

  it('writes the migrated mode under the new key, so the second read does not fall back to the default', () => {
    const muted = memoryStorage({ [audio.legacyMuteKey]: '1' });
    expect(readMode(muted, audio)).toBe('off');
    expect(readMode(muted, audio)).toBe('off');
    expect(muted.items.get(audio.storageKey)).toBe('off');
    const unmuted = memoryStorage({ [audio.legacyMuteKey]: '0' });
    expect(readMode(unmuted, audio)).toBe('song');
    expect(readMode(unmuted, audio)).toBe('song');
    expect(unmuted.items.get(audio.storageKey)).toBe('song');
  });

  it('prefers a stored mode over the old key', () => {
    const both = memoryStorage({ [audio.storageKey]: 'water', [audio.legacyMuteKey]: '1' });
    expect(readMode(both, audio)).toBe('water');
  });

  it('writes the mode under the storage key', () => {
    const storage = memoryStorage();
    writeMode(storage, audio, 'off');
    expect(storage.items.get(audio.storageKey)).toBe('off');
  });

  it('keeps working when the browser refuses storage', () => {
    expect(readMode(refusing, audio)).toBe('song');
    expect(() => writeMode(refusing, audio, 'water')).not.toThrow();
  });

  it('walks song, jingle, water, off in the season, which starts on jingle', () => {
    const christmas = withSeason(config, 'christmas').audio;
    expect(nextMode('song', christmas)).toBe('jingle');
    expect(nextMode('jingle', christmas)).toBe('water');
    expect(nextMode('water', christmas)).toBe('off');
    expect(nextMode('off', christmas)).toBe('song');
    expect(readMode(memoryStorage(), christmas)).toBe('jingle');
  });

  it('ignores a stored jingle when the season is off', () => {
    expect(readMode(memoryStorage({ [audio.storageKey]: 'jingle' }), audio)).toBe(audio.defaultMode);
  });
});
