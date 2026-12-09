// The sound modes (Plan 4i spec 3.1). Pure: the dial's order and the choice kept in the browser.
// `audio` is config.audio: modes (the order), defaultMode, storageKey and legacyMuteKey (the
// Plan 2b mute key, '1' meaning muted, read once and removed). A storage that throws (a private
// window, blocked site data) counts as empty, and the choice lasts for the visit only.

// The next mode on the dial, wrapping from the last to the first; an unknown mode starts over.
export function nextMode(mode, audio) {
  const index = audio.modes.indexOf(mode);
  return audio.modes[(index + 1) % audio.modes.length];
}

export const isSilent = (mode) => mode === 'off';

function getItem(storage, key) {
  try {
    return storage?.getItem(key) ?? null;
  } catch {
    return null;
  }
}

function removeItem(storage, key) {
  try {
    storage?.removeItem(key);
  } catch {
    // Storage refused: the old key stays, and is read the same way next time.
  }
}

// The stored mode, or the one migrated from the Plan 2b mute key, or the default.
export function readMode(storage, audio) {
  const stored = getItem(storage, audio.storageKey);
  if (audio.modes.includes(stored)) return stored;
  const legacy = getItem(storage, audio.legacyMuteKey);
  if (legacy !== null) {
    removeItem(storage, audio.legacyMuteKey);
    const migrated = legacy === '1' ? 'off' : audio.defaultMode;
    writeMode(storage, audio, migrated);
    return migrated;
  }
  return audio.defaultMode;
}

export function writeMode(storage, audio, mode) {
  try {
    storage?.setItem(audio.storageKey, mode);
  } catch {
    // Storage refused: the choice lasts for this visit only.
  }
}
