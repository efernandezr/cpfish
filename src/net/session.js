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

// Only a copy of the last `me` answer, for the title while the server is down, and the id of the
// newest news item the player has seen. The session itself is the HttpOnly cookie, which
// JavaScript never reads.

// A `me` answer that has at least a player: { player, team, settings, news }.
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

// The newest news id the player has seen, or 0.
export function lastNewsSeen(storage, key) {
  try {
    const value = Number(storage?.getItem(key));
    return Number.isInteger(value) && value > 0 ? value : 0;
  } catch {
    return 0;
  }
}

export function markNewsSeen(storage, key, id) {
  try {
    if (Number.isInteger(id) && id > lastNewsSeen(storage, key)) storage?.setItem(key, String(id));
  } catch {
    // Storage refused: the dot shows again next time.
  }
}

// The News tab's dot: a published item newer than the one last seen.
export function newsUnread(latestId, seenId) {
  return Number.isInteger(latestId) && latestId > (seenId || 0);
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

// The one-load flag a language change leaves in sessionStorage: true once, then gone.
export function takeReloadFlag(session, key) {
  try {
    const set = session?.getItem(key) != null;
    if (set) session.removeItem(key);
    return set;
  } catch {
    return false;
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
