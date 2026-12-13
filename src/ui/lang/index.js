// The language block: one dictionary per language, one translator for the page's language.
// src/ui/copy.js is the one door the screens use; it builds its strings from t() and the
// formatters here. English is the fallback for any key another language lacks.
import { config } from '../../../shared/config.js';
import { pickLanguage } from '../../game/language.js';
import en from './en.js';
import es from './es.js';
import ptBR from './pt-BR.js';

export const DICTIONARIES = { en, es, 'pt-BR': ptBR };

function fill(text, params) {
  return text.replace(/\{(\w+)\}/g, (whole, name) => (Object.hasOwn(params, name) ? String(params[name]) : whole));
}

export function createTranslator(code, { dictionaries = DICTIONARIES, languages = config.languages } = {}) {
  const language = languages.supported.includes(code) ? code : languages.fallback;
  const numberFormat = new Intl.NumberFormat(languages.numberLocales[language], { useGrouping: 'always' });
  const pluralRules = new Intl.PluralRules(language);
  const formatNumber = (n) => numberFormat.format(n);
  const formatDate = (iso, options) => new Date(iso).toLocaleDateString(languages.dateLocales[language], options);
  const formatTime = (iso, options) => new Date(iso).toLocaleTimeString(languages.dateLocales[language], options);
  const upper = (text) => text.toLocaleUpperCase(language);

  function t(key, params = {}) {
    const own = dictionaries[language];
    let entry = own && Object.hasOwn(own, key) ? own[key] : undefined;
    if (entry === undefined) {
      const fallback = dictionaries[languages.fallback];
      entry = fallback && Object.hasOwn(fallback, key) ? fallback[key] : undefined;
    }
    if (entry === undefined) throw new Error(`Unknown copy key: ${key}`);
    if (typeof entry === 'string') return fill(entry, params);
    if (params.count === undefined) throw new Error(`Copy key ${key} needs a count`);
    // An exact form ('=0') wins over the category: Brazilian Portuguese writes zero in the plural,
    // while Intl.PluralRules gives 0 the one form.
    const exact = `=${params.count}`;
    const form = (Object.hasOwn(entry, exact) ? entry[exact] : undefined) ?? entry[pluralRules.select(params.count)] ?? entry.other;
    return fill(form, { ...params, count: formatNumber(params.count) });
  }

  return { language, t, formatNumber, formatDate, formatTime, upper };
}

// Node 22 has a global navigator that follows the machine's locale, so without a window the
// fallback applies.
function readEnvironment() {
  if (typeof window === 'undefined') return {};
  const read = (fn) => {
    try {
      return fn();
    } catch {
      return undefined;
    }
  };
  const browser = read(() => {
    const list = navigator.languages;
    return list && list.length ? Array.from(list) : [navigator.language];
  });
  return {
    search: read(() => globalThis.location.search),
    pathname: read(() => globalThis.location.pathname),
    stored: read(() => globalThis.localStorage.getItem(config.languages.storageKey)),
    browser,
  };
}

const translator = createTranslator(pickLanguage(readEnvironment(), config.languages));

export const { language, t, formatNumber, formatDate, formatTime, upper } = translator;
