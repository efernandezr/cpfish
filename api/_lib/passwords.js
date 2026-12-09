// Passwords (Plan 4 spec 4.2): Node's own scrypt, no new dependency. Stored as
// scrypt$<salt>$<hash> in base64 (a 32-byte salt, a 64-byte hash, N 16384, r 8, p 1), compared in
// constant time. The password is taken as Unicode NFC, so the same password typed on two
// keyboards matches. A password is never logged. Server only.
import { randomBytes, scrypt, timingSafeEqual } from 'node:crypto';

const PARAMS = { N: 16384, r: 8, p: 1, maxmem: 64 * 1024 * 1024 };
const SALT_BYTES = 32;
const KEY_BYTES = 64;

function derive(password, salt) {
  return new Promise((resolve, reject) => {
    scrypt(password.normalize('NFC'), salt, KEY_BYTES, PARAMS, (error, key) => (error ? reject(error) : resolve(key)));
  });
}

export async function hashPassword(password) {
  const salt = randomBytes(SALT_BYTES);
  const key = await derive(password, salt);
  return `scrypt$${salt.toString('base64')}$${key.toString('base64')}`;
}

// False for a wrong password and for a stored value that is not one of ours.
export async function verifyPassword(password, stored) {
  if (typeof password !== 'string' || typeof stored !== 'string') return false;
  const [scheme, salt, hash] = stored.split('$');
  if (scheme !== 'scrypt' || !salt || !hash) return false;
  const expected = Buffer.from(hash, 'base64');
  const key = await derive(password, Buffer.from(salt, 'base64'));
  return key.length === expected.length && timingSafeEqual(key, expected);
}

// A stored value no password matches, for the login of an unknown email: checking against it takes
// as long as a real check, so the answer time does not tell which emails have an account.
let dummy;
export async function dummyHash() {
  dummy ??= await hashPassword(randomBytes(16).toString('hex'));
  return dummy;
}
