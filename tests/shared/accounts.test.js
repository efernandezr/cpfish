import { describe, it, expect } from 'vitest';
import { config } from '../../shared/config.js';
import { localPartOf, validLocalPart, fullEmail, normalizeEmail, validEmail, validPassword } from '../../shared/accounts.js';

const domain = config.accounts.allowedDomains[0];

describe('account rules', () => {
  it('keeps only the part before an @ in the email field, without spaces', () => {
    expect(localPartOf('ana.silva')).toBe('ana.silva');
    expect(localPartOf('ana.silva@elsewhere.invalid')).toBe('ana.silva');
    expect(localPartOf(' ana silva ')).toBe('anasilva');
    expect(localPartOf('@')).toBe('');
    expect(localPartOf(undefined)).toBe('');
  });

  it('accepts a plain local part and refuses dots at the ends, double dots and odd characters', () => {
    for (const local of ['ana', 'ana.silva', 'ana_silva+game', 'a1-b2', 'x'.repeat(64)]) expect(validLocalPart(local)).toBe(true);
    for (const local of ['', '.ana', 'ana.', 'ana..silva', 'ana silva', 'ana@x', 'ana,silva', 'x'.repeat(65)]) expect(validLocalPart(local)).toBe(false);
  });

  it('builds the full address with the first allowed domain', () => {
    expect(fullEmail('ana.silva', config)).toBe(`ana.silva@${domain}`);
    expect(fullEmail('ana.silva@elsewhere.invalid', config)).toBe(`ana.silva@${domain}`);
  });

  it('normalizes an email to trimmed lower case', () => {
    expect(normalizeEmail(`  Ana.Silva@${domain.toUpperCase()} `)).toBe(`ana.silva@${domain}`);
    expect(normalizeEmail(42)).toBe('');
  });

  it('takes an email only on an allowed domain', () => {
    expect(validEmail(`ana.silva@${domain}`, config)).toBe(true);
    expect(validEmail('ana.silva@elsewhere.invalid', config)).toBe(false);
    expect(validEmail(`@${domain}`, config)).toBe(false);
    expect(validEmail(`ana..silva@${domain}`, config)).toBe(false);
    expect(validEmail(`ana@x@${domain}`, config)).toBe(false);
    expect(validEmail(undefined, config)).toBe(false);
  });

  it('takes a password of 8 to 72 characters, counted in characters', () => {
    expect(validPassword('12345678', config)).toBe(true);
    expect(validPassword('x'.repeat(72), config)).toBe(true);
    expect(validPassword('1234567', config)).toBe(false);
    expect(validPassword('x'.repeat(73), config)).toBe(false);
    expect(validPassword('\u{1F41F}'.repeat(8), config)).toBe(true);
    expect(validPassword(12345678, config)).toBe(false);
  });
});
