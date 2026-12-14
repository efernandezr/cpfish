import { describe, it, expect } from 'vitest';
import { cleanThanks, thanksLength, validThanks } from '../../shared/thanks-rules.js';

describe('thanks rules', () => {
  it('trims and folds every run of whitespace, line breaks included, into one space', () => {
    expect(cleanThanks('  hi\n\nthere  ')).toBe('hi there');
  });

  it('counts code points of the cleaned text', () => {
    expect(thanksLength('héllo 🌱')).toBe(7);
  });

  it('accepts 1 to maxChars characters, emoji counting as one', () => {
    expect(validThanks('', 200)).toBe(false);
    expect(validThanks('   ', 200)).toBe(false);
    expect(validThanks('a'.repeat(200), 200)).toBe(true);
    expect(validThanks('a'.repeat(201), 200)).toBe(false);
    expect(validThanks('🌱'.repeat(200), 200)).toBe(true);
  });

  it('turns control characters, NUL included, into spaces', () => {
    expect(cleanThanks('a\u0000b\u0007c\u007fd')).toBe('a b c d');
    expect(cleanThanks('\u0000')).toBe('');
  });
});
