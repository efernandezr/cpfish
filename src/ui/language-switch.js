import { searchWithoutLang } from '../game/language.js';

// A language change (onboarding spec): keep the choice, flag the next load so its loading bar
// skips the minimum time, then reload without any ?lang in the address (the stored choice now
// decides). When storage refuses the choice, the address carries ?lang=<code> instead, so the
// reload still shows the new language (for that load).
export function switchLanguage(code, { storage, session, location, languages }) {
  let stored = true;
  try {
    storage.setItem(languages.storageKey, code);
  } catch {
    stored = false;
  }
  try {
    session?.setItem(languages.reloadKey, '1');
  } catch {
    // Storage refused: the next loading bar just keeps its minimum.
  }
  let search = searchWithoutLang(location.search);
  if (!stored) search += `${search ? '&' : '?'}lang=${encodeURIComponent(code)}`;
  location.replace(`${location.pathname}${search}${location.hash}`);
}
