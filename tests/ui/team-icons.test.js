// @vitest-environment jsdom
import { describe, it, expect } from 'vitest';
import { readFileSync } from 'node:fs';
import { config } from '../../shared/config.js';
import { TEAM_ICON_IDS } from '../../shared/team-icons.js';
import { TEAM_ICONS, teamIconSvg, teamTile, teamTileSvg, iconSizeFor } from '../../src/ui/team-icons.js';
import { TEAM_ICON_NAMES } from '../../src/ui/copy.js';

const gauchos = { id: 't1', name: 'DM Argentina', nickname: 'Los Gauchos', icon: 'compass', color: '#eb8200' };

describe('team icons', () => {
  it('draws exactly the 20 ids of shared/team-icons.js, each with a name for screen readers', () => {
    expect(Object.keys(TEAM_ICONS)).toEqual([...TEAM_ICON_IDS]);
    expect(Object.keys(TEAM_ICON_NAMES)).toEqual([...TEAM_ICON_IDS]);
  });

  it('draws every icon in the stroke style, with no fill or color of its own', () => {
    for (const id of TEAM_ICON_IDS) {
      expect(TEAM_ICONS[id]).toMatch(/^<(path|circle|ellipse)/);
      expect(TEAM_ICONS[id]).not.toMatch(/fill=|stroke=|style=|<script/);
    }
    const svg = new DOMParser().parseFromString(teamIconSvg('anchor', 40), 'image/svg+xml').documentElement;
    expect(svg.getAttribute('width')).toBe('40');
    expect(svg.getAttribute('viewBox')).toBe('0 0 24 24');
    expect(svg.getAttribute('stroke-width')).toBe('2');
  });

  it('keeps the markup in this one file under src/ui', () => {
    expect(readFileSync('src/ui/team-icons.js', 'utf8')).toContain("'ship-wheel':");
    expect(readFileSync('shared/team-icons.js', 'utf8')).not.toContain('<path');
  });

  it('builds a tile in the team color with the icon in the tile ink, a quarter-round corner', () => {
    const tile = teamTile(gauchos, 72, { tileInk: config.teams.tileInk });
    expect(tile.className).toBe('team-tile');
    expect(tile.style.width).toBe('72px');
    expect(tile.style.borderRadius).toBe('18px');
    expect(tile.style.background).toMatch(/235, 130, 0|#eb8200/);
    expect(tile.style.color).toMatch(/4, 20, 31|#04141f/);
    expect(tile.getAttribute('aria-label')).toBe('compass');
    expect(tile.querySelector('svg').getAttribute('width')).toBe(String(iconSizeFor(72)));
    expect(iconSizeFor(16)).toBe(12);
    expect(iconSizeFor(44)).toBe(26);
  });

  it('writes the tile as a standalone SVG for the sub sticker', () => {
    const text = teamTileSvg(gauchos, 256, { tileInk: config.teams.tileInk });
    const svg = new DOMParser().parseFromString(text, 'image/svg+xml').documentElement;
    expect(svg.getAttribute('xmlns')).toBe('http://www.w3.org/2000/svg');
    expect(svg.querySelector('rect').getAttribute('fill')).toBe('#eb8200');
    expect(svg.querySelector('rect').getAttribute('rx')).toBe('64');
    expect(svg.querySelector('g').getAttribute('stroke')).toBe('#04141f');
  });
});
