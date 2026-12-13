// The player's language (onboarding spec). Pure: no DOM, no storage. index.html holds the same
// order as early lines; tests/ui/index-language.test.js keeps the two equal.

function decode(text) {
  try {
    return decodeURIComponent(text);
  } catch {
    return text;
  }
}

// A language tag to a supported code, or null. Exact match first (any case), then the part before
// the first `-` (exact or through the aliases).
export function matchLanguage(tag, languages) {
  if (typeof tag !== 'string' || tag === '') return null;
  const lower = tag.toLowerCase();
  const exact = languages.supported.find((code) => code.toLowerCase() === lower);
  if (exact) return exact;
  const base = lower.split('-')[0];
  const baseHit = languages.supported.find((code) => code.toLowerCase() === base);
  if (baseHit) return baseHit;
  const alias = languages.aliases?.[base];
  return alias && languages.supported.includes(alias) ? alias : null;
}

function langFromSearch(search) {
  const text = typeof search === 'string' ? search.replace(/^\?/, '') : '';
  for (const part of text.split('&')) {
    const [rawKey, ...rest] = part.split('=');
    if (decode(rawKey) === 'lang') return decode(rest.join('=').replace(/\+/g, ' '));
  }
  return null;
}

// Address, then storage, then the browser's languages, then English. The English-only paths
// (the admin page) always give the fallback.
export function pickLanguage({ search, stored, browser, pathname }, languages) {
  if (languages.englishOnlyPaths.includes(pathname)) return languages.fallback;
  const fromAddress = matchLanguage(langFromSearch(search), languages);
  if (fromAddress) return fromAddress;
  const fromStorage = matchLanguage(stored, languages);
  if (fromStorage) return fromStorage;
  for (const tag of Array.isArray(browser) ? browser : []) {
    const hit = matchLanguage(tag, languages);
    if (hit) return hit;
  }
  return languages.fallback;
}

// The search string without any `lang` parameter, the others kept as written ('' when none remain).
export function searchWithoutLang(search) {
  const text = typeof search === 'string' ? search.replace(/^\?/, '') : '';
  const kept = [];
  for (const part of text.split('&')) {
    if (part === '') continue;
    const [rawKey] = part.split('=');
    if (decode(rawKey) === 'lang') continue;
    kept.push(part);
  }
  return kept.length ? `?${kept.join('&')}` : '';
}
