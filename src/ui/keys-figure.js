// The controls as a small keyboard picture for the How to play and Pause cards (Task 18): inline
// SVG built from copy.js's CONTROLS_KEYS, so there is no image file and no font download. Colors
// come from the styles.css tokens through the classes below. Each group's keys sit where LAYOUT
// puts them (an arrow cluster, W over S, a wide Space, Esc and H, a mouse), with its label under.

const SVG = 'http://www.w3.org/2000/svg';
const VIEW = { width: 380, height: 232 };
const CAP = 44;
const RADIUS = 8;
// Keys wider than one cap.
const WIDE = { Space: 150, Esc: 56 };
// The top-left corner of each key of each group, in the order the group lists its keys.
const LAYOUT = {
  move: [
    [52, 0],
    [52, 52],
  ],
  turn: [
    [0, 52],
    [104, 52],
  ],
  climb: [
    [212, 0],
    [212, 52],
  ],
  fire: [[0, 150]],
  pause: [[190, 150]],
  hint: [[276, 150]],
};
// Where each group's label sits (the middle of its text line).
const LABELS = { move: [74, 124], turn: [74, 142], climb: [234, 124], look: [336, 124], fire: [75, 216], pause: [218, 216], hint: [298, 216] };
// The mouse glyph's top-left corner and size.
const MOUSE = { x: 318, y: 0, width: 36, height: 56 };

function node(doc, name, attributes, text) {
  const element = doc.createElementNS(SVG, name);
  for (const [key, value] of Object.entries(attributes)) element.setAttribute(key, String(value));
  if (text !== undefined) element.textContent = text;
  return element;
}

function keycap(doc, key, x, y) {
  const width = WIDE[key] ?? CAP;
  const cap = node(doc, 'g', { class: 'keys-figure__key', 'data-key': key });
  cap.append(
    node(doc, 'rect', { class: 'keys-figure__cap', x, y, width, height: CAP, rx: RADIUS }),
    node(
      doc,
      'text',
      {
        class: key.length > 1 ? 'keys-figure__word' : 'keys-figure__glyph',
        x: x + width / 2,
        y: y + CAP / 2,
        'text-anchor': 'middle',
        'dominant-baseline': 'central',
      },
      key,
    ),
  );
  return cap;
}

function mouse(doc) {
  const { x, y, width, height } = MOUSE;
  const glyph = node(doc, 'g', { class: 'keys-figure__mouse' });
  glyph.append(
    node(doc, 'rect', { class: 'keys-figure__cap', x, y, width, height, rx: width / 2 }),
    node(doc, 'line', { class: 'keys-figure__wheel', x1: x + width / 2, y1: y + 10, x2: x + width / 2, y2: y + 20 }),
  );
  return glyph;
}

// controls: CONTROLS_KEYS. label: the sentence a screen reader reads for the whole picture.
export function createKeysFigure(controls, label, { doc = document } = {}) {
  const svg = node(doc, 'svg', {
    class: 'keys-figure',
    viewBox: `0 0 ${VIEW.width} ${VIEW.height}`,
    role: 'img',
    'aria-label': label,
  });
  for (const group of controls) {
    if (group.mouse) svg.append(mouse(doc));
    else {
      const spots = LAYOUT[group.id];
      if (!spots || spots.length !== group.keys.length) throw new Error(`createKeysFigure: no layout for "${group.id}"`);
      group.keys.forEach((key, i) => svg.append(keycap(doc, key, spots[i][0], spots[i][1])));
    }
    const [x, y] = LABELS[group.id];
    svg.append(
      node(doc, 'text', { class: 'keys-figure__label', x, y, 'text-anchor': 'middle', 'dominant-baseline': 'central' }, group.label),
    );
  }
  return svg;
}
