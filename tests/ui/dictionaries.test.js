import { describe, it, expect } from 'vitest';
import { readdirSync, readFileSync } from 'node:fs';
import { DICTIONARIES } from '../../src/ui/lang/index.js';

// Keys whose value may be empty in a language because the line is written in English there.
// Task 4 adds its three keys.
const EMPTY_ALLOWED = [];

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

  it('no value is empty except the in-English lines', () => {
    for (const [code, dictionary] of Object.entries(DICTIONARIES)) {
      for (const [key, entry] of Object.entries(dictionary)) {
        if (EMPTY_ALLOWED.includes(key)) continue;
        for (const form of formsOf(entry)) expect({ code, key, empty: form.trim() === '' }).toEqual({ code, key, empty: false });
      }
    }
  });
});
