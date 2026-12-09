// The 20 team icons (Plan 4 spec 4.3), drawn on a 24 by 24 grid in one stroke style: no fill, a
// 2 px round stroke in currentColor. Each value is the inner markup of an <svg>, from the design
// review's drawn set (its whale and shipwheel are whale-tail and ship-wheel here). The ids live in shared/team-icons.js; this file holds the only markup. A team
// is drawn as its icon in config.teams.tileInk on a rounded tile of the team color, the corner a
// quarter of the tile.
import { TEAM_ICON_IDS } from '../../shared/team-icons.js';
import { TEAM_ICON_NAMES } from './copy.js';

export const TEAM_ICONS = Object.freeze({
  anchor:
    '<circle cx="12" cy="5" r="2"/><path d="M12 7v14M8 10h8M4 13a8 8 0 0 0 16 0"/><path d="M2.5 14.5L4 13l1.5 1.5M18.5 14.5L20 13l1.5 1.5"/>',
  lighthouse:
    '<path d="M9 21l1.4-11h3.2L15 21zM9.6 10h4.8V6.5H9.6zM9 6.5l3-3 3 3M10 15.5h4M6 21h12"/><path d="M3 7l4 1M3 10.5l4-1M21 7l-4 1M21 10.5l-4-1"/>',
  wave:
    '<path d="M2 7c2-2.5 4-2.5 6 0s4 2.5 6 0 4-2.5 6 0M2 12c2-2.5 4-2.5 6 0s4 2.5 6 0 4-2.5 6 0M2 17c2-2.5 4-2.5 6 0s4 2.5 6 0 4-2.5 6 0"/>',
  shell:
    '<path d="M12 19L4 10.5a8 8 0 0 1 16 0z"/><path d="M12 19L8.2 4.4M12 19V3M12 19l3.8-14.6M10 21h4"/>',
  starfish:
    '<path d="M12 2.8l2.5 6 6.6.5-5 4.3 1.6 6.4L12 16.6 6.3 20l1.6-6.4-5-4.3 6.6-.5z"/>',
  crab:
    '<ellipse cx="12" cy="14" rx="6" ry="3.8"/><path d="M7 11.5L4 8.5M4 8.5a2.2 2.2 0 0 1 2.6-3M17 11.5l3-3M20 8.5a2.2 2.2 0 0 0-2.6-3M10 10.4V8.5M14 10.4V8.5M6.6 16l-3.4 2M7.6 17.3L5.4 20M17.4 16l3.4 2M16.4 17.3l2.2 2.7"/>',
  octopus:
    '<path d="M6 12a6 6 0 0 1 12 0"/><path d="M6 12c0 4-2 5-3 6.5M9 12.8c0 4-1 6-2.2 8M12 13v8M15 12.8c0 4 1 6 2.2 8M18 12c0 4 2 5 3 6.5"/><path d="M10 9h.01M14 9h.01"/>',
  'whale-tail':
    '<path d="M12 20v-6.5M12 13.5C8.5 13.5 4 11.5 3 5.5c3 2 6 3 9 3s6-1 9-3c-1 6-5.5 8-9 8"/><path d="M7 21h10"/>',
  dolphin:
    '<path d="M3 16c3-6 9-9.5 15.5-8.5L21 5v4.5c0 4.5-4.5 8.5-10.5 8.5-3 0-5.5-.8-7.5-2z"/><path d="M11 7.6l1.2-3.2 2.3 3.2M3 16l-1 3 3.2-1.1M16.5 10.5h.01"/>',
  turtle:
    '<ellipse cx="12" cy="13.5" rx="6" ry="5"/><circle cx="12" cy="5.6" r="2"/><path d="M12 8.5v10M6 13.5h12M7.6 10L5 8M16.4 10L19 8M7.6 17L5 19M16.4 17L19 19"/>',
  seahorse:
    '<path d="M14.5 3.5c-3 0-5 2-5 4.5L6.5 9l3 .8c.2 2 1.2 3.4 3 4.4-2.4 1.2-3.4 3.4-2.4 5.4 1 1.8 4 1.8 4.7-.1.5-1.6-1.3-2.2-2-1"/><path d="M14.5 3.5c2.5.5 3.5 3 2.5 6.5-.6 2-2 3.4-4.5 4.2M16 9.5l2.5 1.2-2.5 1.6M12.5 6.5h.01"/>',
  jellyfish:
    '<path d="M5 11a7 7 0 0 1 14 0z"/><path d="M8 11c0 3-1.2 4.5 0 6.5S7 20 7.5 21M12 11c0 3 1 4.5 0 6.5s0 2.5 0 3.5M16 11c0 3 1.2 4.5 0 6.5s1 2.5.5 3.5"/>',
  submarine:
    '<path d="M3 14.5a4 4 0 0 1 4-4h10a4 4 0 0 1 0 8H7a4 4 0 0 1-4-4z"/><path d="M10 10.5V7.5h4v3M12 7.5v-3h2.5"/><circle cx="8" cy="14.5" r="1"/><circle cx="12" cy="14.5" r="1"/><circle cx="16" cy="14.5" r="1"/>',
  'ship-wheel':
    '<circle cx="12" cy="12" r="5.5"/><circle cx="12" cy="12" r="1.5"/><path d="M12 2.5v19M2.5 12h19M5.3 5.3l13.4 13.4M18.7 5.3L5.3 18.7"/>',
  compass:
    '<circle cx="12" cy="12" r="9"/><path d="M15.5 8.5l-2 5-5 2 2-5z"/>',
  buoy:
    '<circle cx="12" cy="12" r="9"/><circle cx="12" cy="12" r="4"/><path d="M5.6 5.6l3.6 3.6M14.8 14.8l3.6 3.6M18.4 5.6l-3.6 3.6M9.2 14.8l-3.6 3.6"/>',
  coral:
    '<path d="M12 21V11M12 15.5l-4-3V7.5M12 13l4-3V5M8 9.5L5.5 7.5V4.5M16 7.5l2.5-2V3M8 21h8"/>',
  kelp:
    '<path d="M9 21c-2-4 2-6 0-10s2-6 0-9M15 21c2-4-2-6 0-10s-2-6 0-8"/><path d="M9 11l-3-1.5M9 16l-2.5-.5M15 11l3-1.5M15 6.5l2.5-1"/>',
  pearl:
    '<circle cx="12" cy="10.5" r="3"/><path d="M3 14c2 5.5 16 5.5 18 0zM4 12C4 6 20 6 20 12"/><path d="M11 9.5h.01"/>',
  trident:
    '<path d="M12 22V3M6 4v4.5c0 2.8 2.7 4 6 4s6-1.2 6-4V4M4.5 6L6 3.5 7.5 6M10.5 5L12 2.5 13.5 5M16.5 6L18 3.5 19.5 6"/>',
});

const SVG_OPEN = (size) =>
  `<svg width="${size}" height="${size}" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">`;

// One icon as <svg> markup at size px (the icon picker, the boards).
export function teamIconSvg(id, size = 24) {
  return `${SVG_OPEN(size)}${TEAM_ICONS[id] ?? ''}</svg>`;
}

// The icon's size inside a tile of tilePx: a little over half, never under 12 px.
export const iconSizeFor = (tilePx) => Math.max(12, Math.round(tilePx * 0.58));

// A team's tile as a DOM element: the icon in tileInk on the team color, size px square (24 on
// the title line, 26 to 32 on the boards, 44 on the pick list, 72 on the team page). The label is
// the icon's name for screen readers; the team name always shows next to the tile in text.
export function teamTile(team, size, { tileInk, doc = document }) {
  const tile = doc.createElement('span');
  tile.className = 'team-tile';
  tile.style.width = `${size}px`;
  tile.style.height = `${size}px`;
  tile.style.borderRadius = `${size / 4}px`;
  tile.style.background = team.color;
  tile.style.color = tileInk;
  tile.setAttribute('role', 'img');
  tile.setAttribute('aria-label', TEAM_ICON_NAMES[team.icon] ?? team.icon);
  tile.innerHTML = teamIconSvg(team.icon, iconSizeFor(size));
  return tile;
}

// The same tile as a whole SVG document (the sub's sticker draws it onto a canvas): the rounded
// square in the team color and the icon in tileInk, the stroke scaled with the tile.
export function teamTileSvg(team, size, { tileInk }) {
  const icon = iconSizeFor(size);
  const offset = (size - icon) / 2;
  return [
    `<svg xmlns="http://www.w3.org/2000/svg" width="${size}" height="${size}" viewBox="0 0 ${size} ${size}">`,
    `<rect width="${size}" height="${size}" rx="${size / 4}" fill="${team.color}"/>`,
    `<g transform="translate(${offset} ${offset}) scale(${icon / 24})" fill="none" stroke="${tileInk}" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">${TEAM_ICONS[team.icon] ?? ''}</g>`,
    '</svg>',
  ].join('');
}

export { TEAM_ICON_IDS };
