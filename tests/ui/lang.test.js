// @vitest-environment jsdom
import { describe, expect, it } from 'vitest';
import { createTranslator, language } from '../../src/ui/lang/index.js';

describe('the language block', () => {
  it('fills the slots of an English line', () => {
    const { t } = createTranslator('en', { dictionaries: { en: { 'a.hi': 'Hi {name}' } } });
    expect(t('a.hi', { name: 'Ana' })).toBe('Hi Ana');
  });

  it('falls back to English for a key the language lacks', () => {
    const { t } = createTranslator('es', { dictionaries: { en: { 'a.hi': 'Hi {name}' }, es: {} } });
    expect(t('a.hi', { name: 'Ana' })).toBe('Hi Ana');
  });

  it('throws on a key English does not have', () => {
    const { t } = createTranslator('en', { dictionaries: { en: {} } });
    expect(() => t('a.missing')).toThrow('Unknown copy key: a.missing');
  });

  it('picks the plural form', () => {
    const en = { 'a.v': { one: '{count} video', other: '{count} videos' } };
    const es = { 'a.v': { one: '{count} video', many: '{count} de videos', other: '{count} videos' } };
    const english = createTranslator('en', { dictionaries: { en, es } });
    expect(english.t('a.v', { count: 1 })).toBe('1 video');
    expect(english.t('a.v', { count: 2 })).toBe('2 videos');
    expect(english.t('a.v', { count: 1000 })).toBe('1,000 videos');
    const spanish = createTranslator('es', { dictionaries: { en, es } });
    expect(new Intl.PluralRules('es').select(1000000)).toBe('many');
    expect(spanish.t('a.v', { count: 1000000 })).toBe('1.000.000 de videos');
    expect(spanish.t('a.v', { count: 1000 })).toBe('1.000 videos');
  });

  it('an exact =N form wins over the plural category (zero is plural in Brazilian Portuguese)', () => {
    const { t } = createTranslator('pt-BR');
    expect(new Intl.PluralRules('pt-BR').select(0)).toBe('one');
    expect(t('endCard.cells.eggs', { count: 0 })).toBe('0 Ovos de Ouro');
    expect(t('endCard.cells.eggs', { count: 1 })).toBe('1 Ovo de Ouro');
    expect(t('endCard.cells.eggs', { count: 2 })).toBe('2 Ovos de Ouro');
    const fake = { en: { 'a.v': { one: '{count} video', other: '{count} videos' } }, 'pt-BR': { 'a.v': { '=0': 'nenhum vídeo', one: '{count} vídeo', many: '{count} vídeos', other: '{count} vídeos' } } };
    expect(createTranslator('pt-BR', { dictionaries: fake }).t('a.v', { count: 0 })).toBe('nenhum vídeo');
    expect(createTranslator('en', { dictionaries: fake }).t('a.v', { count: 0 })).toBe('0 videos');
  });

  it('formats numbers with grouping always', () => {
    const dictionaries = { en: {} };
    expect(createTranslator('en', { dictionaries }).formatNumber(1000)).toBe('1,000');
    expect(createTranslator('es', { dictionaries }).formatNumber(1000)).toBe('1.000');
    expect(createTranslator('pt-BR', { dictionaries }).formatNumber(1000)).toBe('1.000');
  });

  it("formats dates with the language's date locale", () => {
    const dictionaries = { en: {} };
    const options = { day: 'numeric', month: 'long' };
    expect(createTranslator('en', { dictionaries }).formatDate('2026-12-07T12:00:00Z', options)).toBe('7 December');
    expect(createTranslator('es', { dictionaries }).formatDate('2026-12-07T12:00:00Z', options)).toBe('7 de diciembre');
  });

  it("formats times with the language's date locale", () => {
    const dictionaries = { en: {} };
    const diveTime = { hour: '2-digit', minute: '2-digit' };
    expect(createTranslator('en', { dictionaries }).formatTime('2026-12-03T14:20:00', diveTime)).toBe('14:20');
    expect(createTranslator('en', { dictionaries }).formatTime('2026-12-03T09:05:00', diveTime)).toBe('09:05');
    const evening = { hour: 'numeric', minute: '2-digit', hour12: true };
    expect(createTranslator('en', { dictionaries }).formatTime('2026-12-03T21:05:00', evening)).toBe('9:05 pm');
    expect(createTranslator('es', { dictionaries }).formatTime('2026-12-03T21:05:00', evening)).toBe('9:05 p. m.');
  });

  it('upper upper-cases text with the translator language', () => {
    const dictionaries = { en: {} };
    expect(createTranslator('en', { dictionaries }).upper('start dive')).toBe('START DIVE');
    expect(createTranslator('es', { dictionaries }).upper('buceo ñandú')).toBe('BUCEO ÑANDÚ');
  });

  it('throws when a plural entry is called without a count', () => {
    const { t } = createTranslator('en', { dictionaries: { en: { 'a.v': { one: '{count} video', other: '{count} videos' } } } });
    expect(() => t('a.v')).toThrow('Copy key a.v needs a count');
  });

  it("the module's language is English in the test environment", () => {
    expect(language).toBe('en');
  });
});

describe('formatRelative', () => {
  const NOW = Date.parse('2026-12-14T12:00:00Z');
  const before = (seconds) => new Date(NOW - seconds * 1000).toISOString();
  it('picks the largest fitting unit in English', () => {
    const { formatRelative } = createTranslator('en');
    expect(formatRelative(before(2), NOW)).toBe('now');
    expect(formatRelative(before(30), NOW)).toBe('30 seconds ago');
    expect(formatRelative(before(5 * 60), NOW)).toBe('5 minutes ago');
    expect(formatRelative(before(2 * 3600), NOW)).toBe('2 hours ago');
    expect(formatRelative(before(86400), NOW)).toBe('yesterday');
    expect(formatRelative(before(3 * 86400), NOW)).toBe('3 days ago');
    expect(formatRelative(before(14 * 86400), NOW)).toBe('2 weeks ago');
  });
  it('speaks the language in force', () => {
    expect(createTranslator('es').formatRelative(before(2 * 3600), NOW)).toBe('hace 2 horas');
    expect(createTranslator('pt-BR').formatRelative(before(2 * 3600), NOW)).toBe('há 2 horas');
  });
});
