// The page tokens against the brand (Plan 4b spec 6; docs/brand-palette.md): every color token in
// src/styles.css's :root is a Syngenta palette color (the sixteen, white, black, the Stone Grey
// tints of black, and the palette's tints toward white in 20 percent steps), one of the three GDM
// approximations, one of the eight team colors (stored in team rows since Plan 4), or one of the
// two colors the page mirrors from the tank; an rgba() token is one of those with an alpha. And the
// title's footer marks are the loading screen's, in the same files and sizes.
import { describe, it, expect } from 'vitest';
import { readFileSync } from 'node:fs';
import { config } from '../../shared/config.js';

const css = readFileSync('src/styles.css', 'utf8');
const html = readFileSync('index.html', 'utf8');
const rootBlock = css.match(/:root\s*{([^}]*)}/)[1].replace(/\/\*[\s\S]*?\*\//g, '');
const tokens = Object.fromEntries([...rootBlock.matchAll(/--([\w-]+):\s*([^;]+);/g)].map(([, name, value]) => [name, value.trim()]));

const hex = (value) => `#${value.toString(16).padStart(6, '0')}`;
const channels = (color) => [1, 3, 5].map((at) => parseInt(color.slice(at, at + 2), 16));
// A palette color mixed toward white by `share` (0.2, 0.4, ...), rounded per channel.
const tint = (color, share) => `#${channels(color).map((c) => Math.round(c + (255 - c) * share).toString(16).padStart(2, '0')).join('')}`;

const SYNGENTA = Object.values(config.brand.syngenta).flatMap((set) => Object.values(set)).map(hex);
const GREYS = ['#ffffff', '#000000', '#333333', '#666666', '#999999', '#cccccc'];
const TINTS = SYNGENTA.flatMap((color) => [0.2, 0.4, 0.6, 0.8].map((share) => tint(color, share)));
const GDM = Object.values(config.brand.colors).map(hex);
const TEAM = config.teams.colors;
// The tank's water (config.render.fogColor) and its deep ink (config.teams.tileInk, the loading
// screen's background), which the page shows behind and around the canvas.
// The Christmas gold (the sub's hull and the third light colour) rings the sound button's jingle mode.
const SCENE = [hex(config.render.fogColor), config.teams.tileInk, '#ffc629'];
const ALLOWED = new Set([...SYNGENTA, ...GREYS, ...TINTS, ...GDM, ...TEAM, ...SCENE]);

function colorsIn(value) {
  const found = [...value.matchAll(/#[0-9a-f]{6}\b/gi)].map(([color]) => color.toLowerCase());
  for (const [, r, g, b] of value.matchAll(/rgba?\(\s*(\d+)\s*,\s*(\d+)\s*,\s*(\d+)/g)) {
    found.push(`#${[r, g, b].map((c) => Number(c).toString(16).padStart(2, '0')).join('')}`);
  }
  return found;
}

describe('the page palette', () => {
  it('reads the 16 Syngenta colors from the config, as docs/brand-palette.md lists them', () => {
    expect(SYNGENTA).toHaveLength(16);
    const readme = readFileSync('docs/brand-palette.md', 'utf8');
    for (const color of SYNGENTA) expect(readme, color).toContain(`\`${color}\``);
  });

  it('uses only palette colors, the GDM approximations, the team colors and the two tank colors', () => {
    const offPalette = Object.entries(tokens).flatMap(([name, value]) => colorsIn(value).filter((color) => !ALLOWED.has(color)).map((color) => `--${name}: ${color}`));
    expect(offPalette).toEqual([]);
    expect(Object.keys(tokens).filter((name) => name.startsWith('color')).length).toBeGreaterThan(10);
  });

  it('moved the off-palette tokens of Plan 4 onto the palette (Plan 4b spec 6)', () => {
    expect(tokens['color-gain']).toBe(hex(config.brand.syngenta.plantGreen.bright));
    expect(tokens['color-egg']).toBe(hex(config.brand.syngenta.sunOrange.bright));
    // Energy Pink core light, tinted 60 percent toward white: 5.5 to 1 on the frame color.
    expect(tokens['color-error']).toBe(tint(hex(config.brand.syngenta.energyPink.coreLight), 0.6));
    expect(tokens['color-scrim']).toBe('rgba(4, 20, 31, 0.62)');
  });

  it('builds the Bridge console tokens from the gain green and the dim ink (Plan 4f)', () => {
    expect(tokens['color-console']).toBe('rgba(4, 20, 31, 0.9)');
    expect(tokens['color-console-line']).toBe('rgba(80, 230, 0, 0.4)');
    expect(tokens['color-console-rule']).toBe('rgba(80, 230, 0, 0.25)');
  });

  it('keeps the scene colors that mirror a token in step with it', () => {
    expect(hex(config.eggModel.haloColor)).toBe(tokens['color-egg']);
    expect(tokens['color-water']).toBe(hex(config.render.fogColor));
    expect(tokens['color-dim']).toBe(config.teams.tileInk);
  });

  it('allows one team color off the palette, the grey of Plan 4 (stored in team rows)', () => {
    expect(TEAM.filter((color) => !SYNGENTA.includes(color))).toEqual(['#9aa7b4']);
  });
});

describe('the brand marks on the title and the loading screen', () => {
  const height = (selector, source) => source.match(new RegExp(`\\${selector}\\s*{[^}]*height:\\s*([^;]+);`))[1].trim();

  it('shows the same two white marks in both, the Syngenta wordmark before the GDM logo', () => {
    const syngenta = html.indexOf(`src="${config.brand.syngentaLogo}"`);
    const gdm = html.indexOf(`src="${config.brand.gdmLogoWhite}"`);
    expect(syngenta).toBeGreaterThan(0);
    expect(gdm).toBeGreaterThan(syngenta);
  });

  it('draws them through the mark tokens: the loading screen sizes, and the title bar sizes (Plan 4i)', () => {
    expect(height('.loading__syngenta', html)).toBe(tokens['mark-syngenta']);
    expect(height('.loading__gdm', html)).toBe(tokens['mark-gdm']);
    expect(height('.title-screen__endorse', css)).toBe('var(--mark-syngenta-title)');
    expect(height('.title-screen__logo', css)).toBe('var(--mark-gdm-title)');
    expect(tokens['mark-syngenta-title']).toBe('26px');
    expect(tokens['mark-gdm-title']).toBe('56px');
    expect(html).toMatch(/\.loading__logos\s*{[^}]*gap:\s*20px;/);
    expect(tokens['mark-gap']).toBe('20px');
  });

  it('loads no font file: the screens use Arial and the HUD a system monospace', () => {
    expect(css).not.toMatch(/@font-face|@import/);
    expect(tokens['font-screen']).toBe('Arial, Helvetica, sans-serif');
    expect(html).not.toMatch(/fonts\.googleapis|\.woff2?/);
  });
});
