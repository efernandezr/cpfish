// Invite codes for teams (team invites spec, Data). Pure: no DOM, no pg, no node: imports, so the
// server and the browser both use it. Six characters from an alphabet without look-alikes
// (no I, L, O, 0 or 1), 31 to the power of 6 codes.
export const INVITE_ALPHABET = 'ABCDEFGHJKMNPQRSTUVWXYZ23456789';
export const INVITE_LENGTH = 6;

// An integer in [0, n) from the platform's secure random source. The 32-bit range is far above
// n, so the modulo bias is negligible for a code that only names a team.
const cryptoPick = (n) => globalThis.crypto.getRandomValues(new Uint32Array(1))[0] % n;

// pick(n) returns an integer in [0, n); tests pass their own.
export function newInviteCode(pick = cryptoPick) {
  let code = '';
  for (let i = 0; i < INVITE_LENGTH; i += 1) code += INVITE_ALPHABET[pick(INVITE_ALPHABET.length)];
  return code;
}

// The code a person typed or a link carried: trimmed and uppercased, or null when it is not a code.
export function normalizeInviteCode(text) {
  if (typeof text !== 'string') return null;
  const code = text.trim().toUpperCase();
  return new RegExp(`^[${INVITE_ALPHABET}]{${INVITE_LENGTH}}$`).test(code) ? code : null;
}

export function inviteLink(origin, code) {
  return `${origin.replace(/\/+$/, '')}/?join=${code}`;
}
