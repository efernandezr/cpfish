import { searchWithoutLang } from '../game/language.js';
import { setLanguage } from './lang/index.js';

// A language change, live (onboarding Task 11b): no reload, no loading screen. Keep the choice in
// storage, set <html lang>, then setLanguage, whose listeners rebuild the copy and redraw every
// mounted screen in place. The address never keeps a `lang` that would beat the stored choice on a
// later load; when storage refuses the choice, the address carries ?lang=<code> instead (replaced
// in place through history, no navigation), so a reload keeps the language. Returns the language
// now in force.
export function switchLanguage(code, { storage, location, history, doc, languages }) {
  let stored = true;
  try {
    storage.setItem(languages.storageKey, code);
  } catch {
    stored = false;
  }
  let search = searchWithoutLang(location.search);
  if (!stored) search += `${search ? '&' : '?'}lang=${encodeURIComponent(code)}`;
  if (search !== location.search) {
    try {
      history?.replaceState(history.state, '', `${location.pathname}${search}${location.hash}`);
    } catch {
      // The address could not change: this page keeps the language anyway.
    }
  }
  const next = languages.supported.includes(code) ? code : languages.fallback;
  if (doc?.documentElement) doc.documentElement.lang = next;
  return setLanguage(next);
}
