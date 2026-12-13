// The top right corner row (Task 8b): one fixed flex row that the language pill (title only) and the
// sound pill (every layer) both mount into, so the language pill always sits to the left of
// whatever the sound pill and its chip take. The first caller creates the row; later callers find it.
export function ensureCorner(root, doc = document) {
  let corner = root.querySelector(':scope > .corner');
  if (!corner) {
    corner = doc.createElement('div');
    corner.className = 'corner';
    root.append(corner);
  }
  return corner;
}
