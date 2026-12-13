import { describe, it, expect } from 'vitest';
import { readdirSync, readFileSync } from 'node:fs';
import { DICTIONARIES } from '../../src/ui/lang/index.js';

// Keys whose value may be empty in a language because the line is written in English there.
const EMPTY_ALLOWED = ['quiz.inEnglish', 'news.inEnglish', 'video.inEnglish'];

// The tight spots (P23, PF13): each line in Spanish and Portuguese stays within its English
// length times BUDGET_RATIO, rounded up. BUDGET_OVERRIDES holds a pixel-checked maximum in
// characters per key where the layout pass (Task 10) shows the ratio is wrong.
const BUDGET_RATIO = 1.3;
const BUDGET_OVERRIDES = {};
const BUDGETED_LANGUAGES = ['es', 'pt-BR'];
const BUDGETED_KEYS = [
  'controlsLine',
  'title.start',
  'title.howTo',
  'title.leaderboard',
  'title.share',
  'bridge.guest.text',
  'bridge.unranked',
  'bridge.offline',
  'bridge.noTeam.0',
  'bridge.noTeam.1',
  'bridge.comms.noTeam',
  'bridge.comms.guest',
  'bridge.comms.practice',
  ...Object.keys(DICTIONARIES.en).filter((key) => key.startsWith('notes.')),
  ...Object.keys(DICTIONARIES.en).filter((key) => key.startsWith('sound.names.')),
  'sound.nudge',
  'net.practice',
  'net.pending',
];

const slotsOf = (text) => new Set([...text.matchAll(/\{(\w+)\}/g)].map((m) => m[1]));
const formsOf = (entry) => (typeof entry === 'string' ? [entry] : Object.values(entry));
const slotsOfEntry = (entry) => new Set(formsOf(entry).flatMap((form) => [...slotsOf(form)]));
const english = DICTIONARIES.en;
const others = Object.entries(DICTIONARIES).filter(([code]) => code !== 'en');

describe('dictionaries', () => {
  it('every language has exactly the keys English has', () => {
    const keys = Object.keys(english).sort();
    for (const [code, dictionary] of Object.entries(DICTIONARIES)) {
      expect({ code, keys: Object.keys(dictionary).sort() }).toEqual({ code, keys });
    }
  });

  it('every translation uses the same slots as its English line', () => {
    for (const [code, dictionary] of others) {
      for (const key of Object.keys(english)) {
        if (!(key in dictionary)) continue;
        const want = [...slotsOfEntry(english[key])].sort();
        expect({ code, key, slots: [...slotsOfEntry(dictionary[key])].sort() }).toEqual({ code, key, slots: want });
      }
    }
  });

  it('every plural entry has the forms Intl.PluralRules lists for its language', () => {
    for (const [code, dictionary] of Object.entries(DICTIONARIES)) {
      const categories = new Intl.PluralRules(code).resolvedOptions().pluralCategories.sort();
      for (const [key, entry] of Object.entries(dictionary)) {
        if (typeof entry === 'string') continue;
        expect({ code, key, forms: Object.keys(entry).sort() }).toEqual({ code, key, forms: categories });
      }
    }
  });

  it('a plural entry in English is a plural entry in every language, and the reverse', () => {
    for (const [code, dictionary] of others) {
      for (const key of Object.keys(english)) {
        if (!(key in dictionary)) continue;
        expect({ code, key, plural: typeof dictionary[key] !== 'string' }).toEqual({ code, key, plural: typeof english[key] !== 'string' });
      }
    }
  });

  it('no dictionary holds an em dash or an en dash', () => {
    const dir = new URL('../../src/ui/lang/', import.meta.url);
    const files = readdirSync(dir).filter((name) => name.endsWith('.js'));
    expect(files).toContain('en.js');
    for (const name of files) {
      expect({ name, dashes: /[\u2013\u2014]/.test(readFileSync(new URL(name, dir), 'utf8')) }).toEqual({ name, dashes: false });
    }
  });

  it('keeps the tight spots inside English length times 1.3', () => {
    expect(BUDGETED_KEYS.filter((key) => key.startsWith('notes.')).length).toBeGreaterThan(0);
    for (const code of BUDGETED_LANGUAGES) {
      const dictionary = DICTIONARIES[code];
      expect(dictionary, code).toBeDefined();
      for (const key of BUDGETED_KEYS) {
        const budget = BUDGET_OVERRIDES[key] ?? Math.ceil(english[key].length * BUDGET_RATIO);
        const text = dictionary[key];
        expect({ code, key, fits: typeof text === 'string' && text.length <= budget, length: text?.length, budget }).toEqual({
          code,
          key,
          fits: true,
          length: text?.length,
          budget,
        });
      }
    }
  });

  it('the in-English lines are empty in English and filled in the other languages', () => {
    for (const key of EMPTY_ALLOWED) {
      expect({ key, value: english[key] }).toEqual({ key, value: '' });
      for (const [code, dictionary] of others) expect({ code, key, filled: dictionary[key].trim() !== '' }).toEqual({ code, key, filled: true });
    }
  });

  it('no value is empty except the in-English lines', () => {
    for (const [code, dictionary] of Object.entries(DICTIONARIES)) {
      for (const [key, entry] of Object.entries(dictionary)) {
        if (EMPTY_ALLOWED.includes(key)) continue;
        for (const form of formsOf(entry)) expect({ code, key, empty: form.trim() === '' }).toEqual({ code, key, empty: false });
      }
    }
  });
});
