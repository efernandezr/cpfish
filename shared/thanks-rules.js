// The thank-you board's text rules (spec 2026-12-14), shared by the card and the function.
// A note is one line of at most config.thanks.maxChars characters (code points).

// Control characters (NUL, which Postgres rejects, and the rest) become spaces; then trimmed, every
// run of whitespace (line breaks too) one space.
export function cleanThanks(text) {
  return String(text).replace(/[\u0000-\u001f\u007f]/g, ' ').replace(/\s+/g, ' ').trim();
}

// Code points of the cleaned text, so an emoji counts as one.
export function thanksLength(text) {
  return [...cleanThanks(text)].length;
}

// True when the cleaned text holds 1 to maxChars characters.
export function validThanks(text, maxChars) {
  const length = thanksLength(text);
  return length >= 1 && length <= maxChars;
}
