// @vitest-environment node
import { describe, it, expect } from 'vitest';
import { readFileSync } from 'node:fs';
import { JSDOM } from 'jsdom';
import { config } from '../../shared/config.js';
import { pickLanguage } from '../../src/game/language.js';
import { CASES } from '../game/language-cases.js';

const html = readFileSync(new URL('../../index.html', import.meta.url), 'utf8');
// Only the early lines run: the module script has no src to load in a bare JSDOM.
const WORDS = { en: 'Loading', es: 'Cargando', 'pt-BR': 'Carregando' };

function load({ search = '', stored = null, browser = [], throwing = false }) {
  return new JSDOM(html, {
    url: `http://localhost:3000/${search}`,
    runScripts: 'dangerously',
    beforeParse(window) {
      Object.defineProperty(window.navigator, 'languages', { value: browser, configurable: true });
      if (throwing) {
        Object.defineProperty(window, 'localStorage', {
          get() {
            throw new Error('storage refused');
          },
          configurable: true,
        });
      } else if (stored !== null) {
        window.localStorage.setItem(config.languages.storageKey, stored);
      }
    },
  }).window.document;
}

describe('index.html early language lines', () => {
  it('the early lines pick the same language as the rule', () => {
    for (const c of CASES) {
      const doc = load(c);
      const want = pickLanguage({ search: c.search, stored: c.stored, browser: c.browser, pathname: '/' }, config.languages);
      expect(doc.documentElement.lang, c.name).toBe(want);
      expect(doc.getElementById('loading-label').textContent, c.name).toBe(WORDS[want]);
    }
  });

  it('the early lines read the configured storage key', () => {
    const doc = new JSDOM(html).window.document;
    const script = doc.querySelector('script[data-lang-rule]');
    expect(script).not.toBeNull();
    expect(script.textContent).toContain(`'${config.languages.storageKey}'`);
  });

  it('the early lines survive a browser that refuses storage', () => {
    const doc = load({ browser: ['es'], throwing: true });
    expect(doc.documentElement.lang).toBe('en');
    expect(doc.getElementById('loading-label').textContent).toBe('Loading');
  });
});
