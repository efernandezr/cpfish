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
  const relativeFormat = new Intl.RelativeTimeFormat(languages.dateLocales[language], { numeric: 'auto' });
  // "2 hours ago": `then` and `now` are times (a Date, an ISO string or milliseconds); the unit is the
  // largest that fits (seconds under a minute, then minutes, hours, days, weeks), and under 10
  // seconds reads as the language's "now".
  const formatRelative = (then, now = Date.now()) => {
    const seconds = Math.round((new Date(then).getTime() - new Date(now).getTime()) / 1000);
    const size = Math.abs(seconds);
    if (size < 10) return relativeFormat.format(0, 'second');
    if (size < 60) return relativeFormat.format(seconds, 'second');
    if (size < 3600) return relativeFormat.format(Math.round(seconds / 60), 'minute');
    if (size < 86400) return relativeFormat.format(Math.round(seconds / 3600), 'hour');
    if (size < 604800) return relativeFormat.format(Math.round(seconds / 86400), 'day');
    return relativeFormat.format(Math.round(seconds / 604800), 'week');
  };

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

  return { language, t, formatNumber, formatDate, formatTime, formatRelative, upper };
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

// The page's language, live (onboarding Task 11b): these bindings change on setLanguage, so an
// importer that reads them when it draws gets the language in force then. Never copy one into a
// module-level constant.
export let language;
export let t;
export let formatNumber;
export let formatDate;
export let formatTime;
export let formatRelative;
export let upper;

function use(translator) {
  ({ language, t, formatNumber, formatDate, formatTime, formatRelative, upper } = translator);
}

use(createTranslator(pickLanguage(readEnvironment(), config.languages)));

const listeners = new Set();

// Every listener hears the new language code, in the order they were added (src/ui/copy.js adds
// its rebuild first, as it loads before any screen). Returns the unsubscribe.
export function onLanguageChange(listener) {
  listeners.add(listener);
  return () => listeners.delete(listener);
}

// Swaps the translator behind t(), the formatters and `language`, then tells the listeners. An
// unsupported code gives the fallback; the language in force already changes nothing. Returns the
// language now in force. A listener that throws is logged and the others still run.
export function setLanguage(code) {
  const next = createTranslator(code);
  if (next.language === language) return language;
  use(next);
  for (const listener of [...listeners]) {
    try {
      listener(language);
    } catch (error) {
      console.error('language: a listener failed', error);
    }
  }
  return language;
}
