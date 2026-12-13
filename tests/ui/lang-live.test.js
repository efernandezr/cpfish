// @vitest-environment jsdom
import { afterEach, describe, expect, it, vi } from 'vitest';
import { DICTIONARIES, setLanguage, onLanguageChange, language, t, formatNumber, upper } from '../../src/ui/lang/index.js';
import { TITLE_COPY, NEWS_COPY, FIRST_RUN_COPY, CONTROLS_KEYS, formatScore, buildCopy } from '../../src/ui/copy.js';

const es = DICTIONARIES.es;

afterEach(() => {
  setLanguage('en');
});

describe('setLanguage', () => {
  it('swaps the translator, the formatters and the language', () => {
    expect(language).toBe('en');
    expect(setLanguage('es')).toBe('es');
    expect(language).toBe('es');
    expect(t('title.start')).toBe(es['title.start']);
    expect(formatNumber(1000)).toBe('1.000');
    expect(upper('ñandú')).toBe('ÑANDÚ');
    setLanguage('pt-BR');
    expect(language).toBe('pt-BR');
    expect(t('title.start')).toBe(DICTIONARIES['pt-BR']['title.start']);
  });

  it('an unsupported code gives the fallback', () => {
    setLanguage('es');
    expect(setLanguage('fr')).toBe('en');
    expect(language).toBe('en');
  });
});

describe('onLanguageChange', () => {
  it('tells each listener the new code, once a change, until it unsubscribes', () => {
    const heard = vi.fn();
    const off = onLanguageChange(heard);
    setLanguage('es');
    expect(heard).toHaveBeenCalledWith('es');
    setLanguage('es');
    expect(heard).toHaveBeenCalledTimes(1);
    off();
    setLanguage('pt-BR');
    expect(heard).toHaveBeenCalledTimes(1);
  });

  it('a listener that throws does not stop the others', () => {
    const error = vi.spyOn(console, 'error').mockImplementation(() => {});
    const offBad = onLanguageChange(() => {
      throw new Error('boom');
    });
    const good = vi.fn();
    const offGood = onLanguageChange(good);
    setLanguage('es');
    expect(good).toHaveBeenCalledWith('es');
    expect(error).toHaveBeenCalled();
    offBad();
    offGood();
    error.mockRestore();
  });
});

describe('copy after a language change', () => {
  it('a value read after setLanguage is in the new language', () => {
    expect(TITLE_COPY.start).toBe(DICTIONARIES.en['title.start']);
    setLanguage('es');
    expect(TITLE_COPY.start).toBe(es['title.start']);
    expect(NEWS_COPY.tab).toBe(es['news.tab']);
    expect(FIRST_RUN_COPY.welcome.goal).toBe(es['firstRun.welcome.goal']);
    expect(CONTROLS_KEYS[0].label).toBe(es['controlsKeys.move.label']);
    expect(formatScore(6450)).toBe('6.450');
    setLanguage('en');
    expect(TITLE_COPY.start).toBe(DICTIONARIES.en['title.start']);
  });

  it('copy is rebuilt before any later listener runs', () => {
    let seen = null;
    const off = onLanguageChange(() => {
      seen = TITLE_COPY.start;
    });
    setLanguage('es');
    expect(seen).toBe(es['title.start']);
    off();
  });

  it('buildCopy rebuilds from the language in force', () => {
    setLanguage('es');
    const before = TITLE_COPY;
    buildCopy();
    expect(TITLE_COPY).not.toBe(before);
    expect(TITLE_COPY.start).toBe(es['title.start']);
  });
});
