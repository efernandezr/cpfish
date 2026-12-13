import { describe, it, expect } from 'vitest';
import { config } from '../../shared/config.js';
import { matchLanguage, pickLanguage, searchWithoutLang } from '../../src/game/language.js';
import { CASES } from './language-cases.js';

const L = config.languages;

describe('language rule', () => {
  it('matchLanguage maps tags to the three languages', () => {
    expect(matchLanguage('es-MX', L)).toBe('es');
    expect(matchLanguage('ES', L)).toBe('es');
    expect(matchLanguage('pt-PT', L)).toBe('pt-BR');
    expect(matchLanguage('pt', L)).toBe('pt-BR');
    expect(matchLanguage('pt-br', L)).toBe('pt-BR');
    expect(matchLanguage('en-GB', L)).toBe('en');
    expect(matchLanguage('zh-CN', L)).toBeNull();
    expect(matchLanguage('', L)).toBeNull();
    expect(matchLanguage(undefined, L)).toBeNull();
  });

  it('pickLanguage follows the order address, storage, browser, English', () => {
    for (const c of CASES) {
      const got = pickLanguage({ search: c.search, stored: c.stored, browser: c.browser, pathname: '/' }, L);
      expect(got, c.name).toBe(c.expected);
    }
  });

  it('the admin page is always English', () => {
    expect(pickLanguage({ search: '?lang=es', stored: 'es', browser: ['es'], pathname: '/admin.html' }, L)).toBe('en');
  });

  it('searchWithoutLang drops only lang', () => {
    expect(searchWithoutLang('?lang=es&debug')).toBe('?debug');
    expect(searchWithoutLang('?lang=es')).toBe('');
    expect(searchWithoutLang('?debug&lang=pt-BR&low')).toBe('?debug&low');
    expect(searchWithoutLang('')).toBe('');
  });
});
