import { describe, it, expect } from 'vitest';
import { hashPassword, verifyPassword, dummyHash } from '../../api/_lib/passwords.js';

describe('passwords', () => {
  it('stores scrypt$salt$hash with a 32-byte salt and a 64-byte hash, never the password', async () => {
    const stored = await hashPassword('sea-turtle-42');
    const [scheme, salt, hash] = stored.split('$');
    expect(scheme).toBe('scrypt');
    expect(Buffer.from(salt, 'base64')).toHaveLength(32);
    expect(Buffer.from(hash, 'base64')).toHaveLength(64);
    expect(stored).not.toContain('sea-turtle-42');
  });

  it('verifies the right password and rejects a wrong one', async () => {
    const stored = await hashPassword('sea-turtle-42');
    expect(await verifyPassword('sea-turtle-42', stored)).toBe(true);
    expect(await verifyPassword('sea-turtle-43', stored)).toBe(false);
    expect(await verifyPassword('', stored)).toBe(false);
  });

  it('salts every hash, so one password gives two different stored values', async () => {
    expect(await hashPassword('same-password')).not.toBe(await hashPassword('same-password'));
  });

  it('matches the same password typed with a combining accent or a precomposed one', async () => {
    const stored = await hashPassword('José-1234');
    expect(await verifyPassword('José-1234', stored)).toBe(true);
  });

  it('rejects a stored value that is not one of its own', async () => {
    for (const stored of ['', 'plain', 'bcrypt$x$y', 'scrypt$$', null]) expect(await verifyPassword('anything', stored)).toBe(false);
    expect(await verifyPassword('anything', await dummyHash())).toBe(false);
  });
});
