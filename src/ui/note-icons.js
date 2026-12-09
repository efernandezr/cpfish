// The crew radio's pictures (Plan 2b): flat SVG portraits of the Skipper, the Doc, the Doc's old
// man variant and the Lookout, and the small note icons, all as inline SVG strings built in code
// (no image file; the only image is a brand mark from public/brand). noteFace() decides what a
// note shows: its speaker's portrait with the note's icon as a badge, or, for a portrait variant
// or a brand mark, that picture in the portrait's place with no badge.

const INK = '#1a2a33';
const SKIN = '#f2c79b';

const svg = (viewBox, body) => `<svg viewBox="${viewBox}" aria-hidden="true" focusable="false">${body}</svg>`;
const eyes = (y) => `<circle cx="20" cy="${y}" r="1.5" fill="${INK}"/><circle cx="28" cy="${y}" r="1.5" fill="${INK}"/>`;
const smile = (y) => `<path d="M20.5 ${y}q3.5 2.6 7 0" fill="none" stroke="${INK}" stroke-width="1.5" stroke-linecap="round"/>`;
const glasses = (y) =>
  `<g fill="none" stroke="${INK}" stroke-width="1.3"><circle cx="20" cy="${y}" r="3"/><circle cx="28" cy="${y}" r="3"/><path d="M23 ${y}h2"/></g>`;

// 48 by 48, the face centered at (24, 25).
export const PORTRAITS = {
  // A captain's cap with a gold badge, a short brown beard, a navy jacket.
  skipper: svg(
    '0 0 48 48',
    `<path d="M9 48c0-8 6.5-13 15-13s15 5 15 13z" fill="#1f3b57"/>` +
      `<circle cx="24" cy="25" r="10" fill="${SKIN}"/>` +
      `<path d="M14.5 26c1 7 4.5 10.5 9.5 10.5s8.5-3.5 9.5-10.5c-2.5 3-6 4-9.5 4s-7-1-9.5-4z" fill="#6b4a2f"/>` +
      `<path d="M12 18c0-5.5 5-9 12-9s12 3.5 12 9z" fill="#1f3b57"/>` +
      `<rect x="11" y="16.5" width="26" height="3.5" rx="1.75" fill="#ffffff"/>` +
      `<rect x="10" y="19.5" width="28" height="2.6" rx="1.3" fill="#14283b"/>` +
      `<circle cx="24" cy="13.5" r="2.2" fill="#ffaa00"/>` +
      eyes(25) +
      smile(30),
  ),
  // Dark hair, round glasses, a white lab coat over a teal collar.
  doc: svg(
    '0 0 48 48',
    `<path d="M9 48c0-8 6.5-13 15-13s15 5 15 13z" fill="#ffffff"/>` +
      `<path d="M20 35l4 5 4-5z" fill="#00a0be"/>` +
      `<circle cx="24" cy="25" r="10" fill="${SKIN}"/>` +
      `<path d="M13.5 23c0-7 4.5-11 10.5-11s10.5 4 10.5 11c-2-3-5-4.5-10.5-4.5s-8.5 1.5-10.5 4.5z" fill="#3b2a1e"/>` +
      glasses(25) +
      smile(30.5),
  ),
  // The Doc's old man variant for Marco's fact: bald on top, grey hair at the sides, a grey beard,
  // the same round glasses.
  'doc-old': svg(
    '0 0 48 48',
    `<path d="M9 48c0-8 6.5-13 15-13s15 5 15 13z" fill="#ffffff"/>` +
      `<circle cx="24" cy="25" r="10" fill="${SKIN}"/>` +
      `<path d="M13.5 25c-1-4 0-7 1.8-8.2.3 2.5.6 4.6 1.4 6.2zM34.5 25c1-4 0-7-1.8-8.2-.3 2.5-.6 4.6-1.4 6.2z" fill="#c9ced3"/>` +
      `<path d="M14 26.5c.5 8 4.5 13 10 13s9.5-5 10-13c-2.5 2.5-6 3.5-10 3.5s-7.5-1-10-3.5z" fill="#dfe3e6"/>` +
      `<path d="M19.5 30.5q4.5-2 9 0" fill="none" stroke="#b9bfc4" stroke-width="1.6" stroke-linecap="round"/>` +
      glasses(24.5) +
      smile(32),
  ),
  // A headset with a microphone and a magenta cap, binoculars on a strap.
  lookout: svg(
    '0 0 48 48',
    `<path d="M9 48c0-8 6.5-13 15-13s15 5 15 13z" fill="#334c56"/>` +
      `<circle cx="24" cy="25" r="10" fill="${SKIN}"/>` +
      `<path d="M13.5 21c0-6 4.5-9.5 10.5-9.5s10.5 3.5 10.5 9.5z" fill="#ab2e78"/>` +
      `<path d="M13 25a11 11 0 0 1 22 0" fill="none" stroke="${INK}" stroke-width="1.6"/>` +
      `<rect x="11" y="23" width="4" height="7" rx="2" fill="${INK}"/><rect x="33" y="23" width="4" height="7" rx="2" fill="${INK}"/>` +
      `<path d="M13 30q2 5 7 5.5" fill="none" stroke="${INK}" stroke-width="1.3"/><circle cx="20.5" cy="35.5" r="1.3" fill="${INK}"/>` +
      `<rect x="18" y="40" width="5" height="5" rx="1.5" fill="${INK}"/><rect x="25" y="40" width="5" height="5" rx="1.5" fill="${INK}"/>` +
      eyes(25.5) +
      smile(30),
  ),
  // The player as captain (Plan 4f, the Bridge console): the Skipper's face under a red cap with a
  // white band, a dark red brim and a gold badge, a white collar on the navy jacket. The crew
  // radio keeps the navy Skipper, so the player and the crew never look alike.
  captain: svg(
    '0 0 48 48',
    `<path d="M9 48c0-8 6.5-13 15-13s15 5 15 13z" fill="#1f3b57"/>` +
      `<path d="M20 35l4 5 4-5z" fill="#ffffff"/>` +
      `<circle cx="24" cy="25" r="10" fill="${SKIN}"/>` +
      `<path d="M14.5 26c1 7 4.5 10.5 9.5 10.5s8.5-3.5 9.5-10.5c-2.5 3-6 4-9.5 4s-7-1-9.5-4z" fill="#6b4a2f"/>` +
      `<path d="M11 18c0-6 5.5-10 13-10s13 4 13 10z" fill="#d42a20"/>` +
      `<rect x="11" y="16.5" width="26" height="3.5" rx="1.75" fill="#ffffff"/>` +
      `<rect x="10" y="19.5" width="28" height="2.6" rx="1.3" fill="#7a1712"/>` +
      `<circle cx="24" cy="13" r="2.4" fill="#ffaa00"/>` +
      eyes(25) +
      smile(30),
  ),
  // A visitor without a session (Plan 4f): a grey silhouette, the cap only a dashed outline, a
  // question mark for a face.
  guest: svg(
    '0 0 48 48',
    `<path d="M9 48c0-8 6.5-13 15-13s15 5 15 13z" fill="#5b7480"/>` +
      `<circle cx="24" cy="25" r="10" fill="#7d949e"/>` +
      `<path d="M11 18c0-6 5.5-10 13-10s13 4 13 10z" fill="none" stroke="#a9bcc4" stroke-width="1.6" stroke-dasharray="2.5 2"/>` +
      `<rect x="10" y="19.5" width="28" height="2.6" rx="1.3" fill="#a9bcc4"/>` +
      `<text x="24" y="29" text-anchor="middle" font-size="9" font-weight="700" fill="#04141f" font-family="Arial">?</text>`,
  ),
};

// 24 by 24, drawn in currentColor (the badge sets it to the category color).
export const NOTE_ICONS = {
  bug: svg(
    '0 0 24 24',
    `<g fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"><ellipse cx="12" cy="14" rx="5" ry="6"/><path d="M12 8v12M7 12H3M21 12h-4M7.5 17l-3 2.5M16.5 17l3 2.5M9 8.5 7 5M15 8.5 17 5"/></g>`,
  ),
  // A ring seen at a slant, with a spark: the rings tip (Plan 4b).
  ring: svg(
    '0 0 24 24',
    `<ellipse cx="11" cy="13" rx="8" ry="5.5" fill="none" stroke="currentColor" stroke-width="2.4"/><path d="M19 3.5v4M17 5.5h4" stroke="currentColor" stroke-width="1.6" stroke-linecap="round"/>`,
  ),
  play: svg(
    '0 0 24 24',
    `<circle cx="12" cy="12" r="9" fill="none" stroke="currentColor" stroke-width="2"/><path d="M10 8.5v7l6-3.5z" fill="currentColor"/>`,
  ),
  warning: svg(
    '0 0 24 24',
    `<path d="M12 3 2.5 20h19z" fill="none" stroke="currentColor" stroke-width="2" stroke-linejoin="round"/><path d="M12 9.5v5" stroke="currentColor" stroke-width="2" stroke-linecap="round"/><circle cx="12" cy="17.3" r="1.2" fill="currentColor"/>`,
  ),
  // A jellyfish: a bell and three tentacles, for the jellyfish alert (Plan 4b).
  jelly: svg(
    '0 0 24 24',
    `<path d="M4.5 12a7.5 7.5 0 0 1 15 0z" fill="none" stroke="currentColor" stroke-width="2" stroke-linejoin="round"/><path d="M8 12.5c-1 2.5 1 4-0.5 7M12 12.5v8M16 12.5c1 2.5-1 4 0.5 7" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round"/>`,
  ),
  egg: svg(
    '0 0 24 24',
    `<path d="M12 2.5c-4 0-7 6.5-7 11a7 7 0 0 0 14 0c0-4.5-3-11-7-11z" fill="#ffc83d" stroke="#b07a00" stroke-width="1.2"/><path d="M9 9.5c.6-1.6 1.5-2.8 2.6-3.4" fill="none" stroke="#fff6c8" stroke-width="1.4" stroke-linecap="round"/>`,
  ),
  // A party balloon with a question mark, its knot and a wavy string: the quiz tip (Plan 4d).
  balloon: svg(
    '0 0 24 24',
    `<ellipse cx="12" cy="9" rx="6" ry="7" fill="none" stroke="currentColor" stroke-width="2"/><path d="M10.3 6.8a1.8 1.8 0 1 1 2.5 1.7c-.6.4-.8.8-.8 1.5" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linecap="round"/><circle cx="12" cy="12" r="0.9" fill="currentColor"/><path d="M11 16.3h2l-1 1.5zM12 17.8c-1.4 1.4 1.4 2.6 0 4.2" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round"/>`,
  ),
};

// What the radio shows for a note: { portrait } (an SVG string) or { mark } (an image URL from
// brandMarks), and a badge (an SVG string or null). Throws for an icon it does not know, so a
// typo in DIVE_NOTES fails the tests instead of showing an empty face.
export function noteFace(note, brandMarks = {}) {
  if (PORTRAITS[note.icon]) return { portrait: PORTRAITS[note.icon], mark: null, badge: null };
  if (brandMarks[note.icon]) return { portrait: null, mark: brandMarks[note.icon], badge: null };
  if (!NOTE_ICONS[note.icon] || !PORTRAITS[note.speaker]) {
    throw new Error(`noteFace: no picture for note "${note.id}" (icon "${note.icon}", speaker "${note.speaker}")`);
  }
  return { portrait: PORTRAITS[note.speaker], mark: null, badge: NOTE_ICONS[note.icon] };
}
