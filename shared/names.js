// A player's name (Plan 3 note, section 4), one rule for the Register screen and the server. Pure.

// The name as stored and shown: Unicode NFC, trimmed, every run of white space one space.
export function cleanName(value) {
  if (typeof value !== 'string') return '';
  return value.normalize('NFC').trim().replace(/\s+/g, ' ');
}

// What registration upserts on, with the team: the clean name in lower case.
export function nameKey(name) {
  return cleanName(name).toLowerCase();
}

// A clean name of server.nameMin to server.nameMax characters (not UTF-16 units), with no
// control or format characters (zero-width spaces, joiners).
export function validName(name, { server }) {
  const length = [...name].length;
  return length >= server.nameMin && length <= server.nameMax && !/[\p{Cc}\p{Cf}]/u.test(name);
}
