// Account rules (Plan 4 spec 4.2), one rule for the screens and the server. Pure: no pg, no DOM.
// config: the shared config (its `accounts` entry).

// What the email fields keep of what the player types: the part before any @ (the suffix
// @<allowedDomains[0]> is fixed beside the field), with spaces removed.
export function localPartOf(text) {
  if (typeof text !== 'string') return '';
  return text.split('@')[0].replace(/\s+/g, '');
}

// A local part the server takes: 1 to 64 characters from letters, digits and . _ % + -, not
// starting or ending with a dot, never two dots in a row.
export function validLocalPart(local) {
  return typeof local === 'string' && local.length >= 1 && local.length <= 64 && /^[A-Za-z0-9_%+-]+(\.[A-Za-z0-9_%+-]+)*$/.test(local);
}

// The full address the client sends: the local part and the first allowed domain.
export function fullEmail(local, { accounts }) {
  return `${localPartOf(local)}@${accounts.allowedDomains[0]}`;
}

// An email as stored and compared: trimmed and lowercased.
export function normalizeEmail(value) {
  return typeof value === 'string' ? value.trim().toLowerCase() : '';
}

// A normalized email with a valid local part and a domain in accounts.allowedDomains.
export function validEmail(email, { accounts }) {
  if (typeof email !== 'string') return false;
  const at = email.lastIndexOf('@');
  if (at < 1) return false;
  return validLocalPart(email.slice(0, at)) && accounts.allowedDomains.includes(email.slice(at + 1));
}

// A password of accounts.passwordMin to passwordMax characters (code points); nothing else is
// enforced (spec 4.2).
export function validPassword(password, { accounts }) {
  if (typeof password !== 'string') return false;
  const length = [...password].length;
  return length >= accounts.passwordMin && length <= accounts.passwordMax;
}
