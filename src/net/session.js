// What the browser remembers between visits (Plan 4 spec 4.1 and 4.9). Every storage call sits in
// try and catch: a browser that refuses storage (a private window, blocked site data) just
// remembers nothing.
import { normalizeInviteCode } from '../../shared/invite-code.js';

export function browserStorage() {
  try {
    return globalThis.localStorage ?? null;
  } catch {
    return null;
  }
}

// The tab's sessionStorage (team invites): a ?join= code lives there until it is answered, so a
// reload or Log in keeps it and a new tab does not.
export function browserSession() {
  try {
    return globalThis.sessionStorage ?? null;
  } catch {
    return null;
  }
}

// Back from the team page to the game (2026-12-14): the page marks this tab just before it goes,
// and the game reads the mark once at boot (it removes it), so the loading screen skips its banner
// and minimum time. index.html reads the same key to paint the plain layer before the bundle runs.
export function markQuickReturn(tabStorage, key) {
  try {
    tabStorage?.setItem(key, '1');
  } catch {
    // Refused: the game shows the full loading screen, as on any visit.
  }
}

export function takeQuickReturn(tabStorage, key) {
  try {
    const marked = tabStorage?.getItem(key) === '1';
    tabStorage?.removeItem(key);
    return marked;
  } catch {
    return false;
  }
}

// Only a copy of the last `me` answer, for the title while the server is down. The session itself
// is the HttpOnly cookie, which JavaScript never reads.

// A `me` answer that has at least a player: { player, team, settings }.
export function loadMe(storage, key) {
  try {
    const value = JSON.parse(storage?.getItem(key) ?? 'null');
    if (value && typeof value.player?.id === 'string' && typeof value.player?.name === 'string') return value;
  } catch {
    // Unreadable or refused: nothing cached.
  }
  return null;
}

export function saveMe(storage, key, me) {
  try {
    storage?.setItem(key, JSON.stringify(me));
  } catch {
    // Storage refused: the offline title shows no player line.
  }
}

export function clearMe(storage, key) {
  try {
    storage?.removeItem(key);
  } catch {
    // Storage refused: nothing was kept.
  }
}

// A ?join= code waiting for the invite card, or null.
export function loadInvite(storage, key) {
  try {
    return normalizeInviteCode(storage?.getItem(key) ?? null);
  } catch {
    return null;
  }
}

export function saveInvite(storage, key, code) {
  try {
    storage?.setItem(key, code);
  } catch {
    // Storage refused: the code is used on this load only.
  }
}

export function clearInvite(storage, key) {
  try {
    storage?.removeItem(key);
  } catch {
    // Storage refused: nothing was kept.
  }
}

// The first-run mark (onboarding spec section 4.1): written when the first run ends, or when a
// player with a team is seen, so the guided steps never come back to a browser that has played.
export function loadFirstRunMark(storage, key) {
  try {
    return storage?.getItem(key) != null;
  } catch {
    return false;
  }
}

export function saveFirstRunMark(storage, key) {
  try {
    storage?.setItem(key, '1');
  } catch {
    // Storage refused: the first run may show again on a later visit.
  }
}
