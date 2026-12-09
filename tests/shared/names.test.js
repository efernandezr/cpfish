import { describe, it, expect } from 'vitest';
import { config } from '../../shared/config.js';
import { cleanName, nameKey, validName } from '../../shared/names.js';

describe('player names', () => {
  it('trims a name, collapses its spaces and keys it in lower case', () => {
    expect(cleanName('  Ana   Silva \n')).toBe('Ana Silva');
    expect(nameKey('  ANA  silva ')).toBe('ana silva');
    expect(cleanName(42)).toBe('');
    // The same name typed with a combining accent and with a precomposed one is one name.
    expect(nameKey('José')).toBe(nameKey('José'));
  });

  it('accepts 1 to 40 characters after trimming, with no control characters', () => {
    expect(validName('A', config)).toBe(true);
    expect(validName('x'.repeat(40), config)).toBe(true);
    expect(validName('x'.repeat(41), config)).toBe(false);
    expect(validName('', config)).toBe(false);
    expect(validName('Ana\u0000Silva', config)).toBe(false);
    // Counted in characters, not UTF-16 units: 40 emoji fit.
    expect(validName('\u{1F41F}'.repeat(40), config)).toBe(true);
  });

  it('rejects format characters, so two different-looking names cannot collide', () => {
    expect(validName('Ana​Silva', config)).toBe(false);
    expect(validName('‍', config)).toBe(false);
    expect(validName('Ana Silva', config)).toBe(true);
    expect(validName('José Núñez', config)).toBe(true);
  });
});
