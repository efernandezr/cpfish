import { searchWithoutLang } from '../game/language.js';

// A language change (onboarding spec): keep the choice, flag the next load so its loading bar
// skips the minimum time, then reload without any ?lang in the address (the stored choice now
// decides). Refused storage is not an error: the reload still happens, with the address cleared.
export function switchLanguage(code, { storage, session, location, languages }) {
  try {
    storage?.setItem(languages.storageKey, code);
  } catch {
    // Storage refused: this load shows the new language only if the address kept it.
  }
  try {
    session?.setItem(languages.reloadKey, '1');
  } catch {
    // Storage refused: the next loading bar just keeps its minimum.
  }
  location.replace(`${location.pathname}${searchWithoutLang(location.search)}${location.hash}`);
}
