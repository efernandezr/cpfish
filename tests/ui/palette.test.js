// The page tokens against the brand (Plan 4b spec 6; docs/brand-palette.md): every color token in
// src/styles.css's :root is a Syngenta palette color (the sixteen, white, black, the Stone Grey
// tints of black, and the palette's tints toward white in 20 percent steps), one of the three GDM
// approximations, one of the eight team colors (stored in team rows since Plan 4), or one of the
// two colors the page mirrors from the tank; an rgba() token is one of those with an alpha. And the
// title's footer marks are the loading screen's, in the same files and sizes. Since Task 11d the one
// font file is Rubik, the cards' type, and the cards' glass is built from those tokens.
import { describe, it, expect } from 'vitest';
import { existsSync, readFileSync } from 'node:fs';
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

  it('loads one font file, Rubik for the cards, from the game itself: the screens stay Arial and the HUD a system monospace (Task 11d)', () => {
    expect(css).not.toMatch(/@import/);
    const faces = [...css.matchAll(/@font-face\s*{([^}]*)}/g)].map(([, body]) => body);
    expect(faces).toHaveLength(1);
    expect(faces[0]).toMatch(/font-family:\s*'Rubik';/);
    expect(faces[0]).toMatch(/font-weight:\s*300 900;/);
    expect(faces[0]).toMatch(/font-display:\s*swap;/);
    expect(faces[0]).toContain("url('/fonts/rubik-latin.woff2')");
    expect(existsSync('public/fonts/rubik-latin.woff2')).toBe(true);
    expect(readFileSync('public/fonts/Rubik-OFL.txt', 'utf8')).toContain('SIL Open Font License');
    expect(tokens['font-card']).toBe("'Rubik', Arial, Helvetica, sans-serif");
    expect(tokens['font-screen']).toBe('Arial, Helvetica, sans-serif');
    expect(tokens['font-hud']).toBe('ui-monospace, "SF Mono", Menlo, Consolas, monospace');
    const preload = '<link rel="preload" href="/fonts/rubik-latin.woff2" as="font" type="font/woff2" crossorigin>';
    expect(html).not.toMatch(/fonts\.googleapis/);
    expect(html).toContain(preload);
    expect(readFileSync('team.html', 'utf8')).toContain(preload);
    expect(readFileSync('admin.html', 'utf8')).not.toMatch(/\.woff2?/);
  });
});

describe('the cards in Deep glass (Task 11d)', () => {
  const rule = (selector, source = css) => source.match(new RegExp(`(?:^|\\n)${selector.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}\\s*{([^}]*)}`))[1];

  it('builds the glass from the tank ink and white with alphas, the fallback the solid ink at 94 percent', () => {
    expect(tokens['glass-fill']).toBe(`rgba(4, 20, 31, 0.62)`);
    expect(tokens['glass-solid']).toBe(`rgba(4, 20, 31, 0.94)`);
    expect(tokens['glass-wash']).toBe(`rgba(4, 20, 31, 0.55)`);
    expect(tokens['glass-blur']).toBe('blur(18px) saturate(140%)');
    expect(tokens['glass-border']).toBe('rgba(255, 255, 255, 0.18)');
    expect(tokens['glass-shadow']).toContain('inset 0 1px 0 rgba(255, 255, 255, 0.28)');
    expect(tokens['radius-glass']).toBe('24px');
    expect(config.teams.tileInk).toBe('#04141f');
  });

  it('puts every framed card on the glass, set in Rubik, over a lighter wash', () => {
    for (const selector of ['.card', '.first-run__panel', '.video-modal__panel', '.howto__card']) {
      const body = rule(selector);
      expect(body, selector).toContain('background: var(--glass-fill);');
      expect(body, selector).toContain('backdrop-filter: var(--glass-blur);');
      expect(body, selector).toContain('-webkit-backdrop-filter: var(--glass-blur);');
      expect(body, selector).toContain('border-radius: var(--radius-glass);');
    }
    expect(rule('.card')).toContain('font-family: var(--font-card);');
    expect(rule('.card-backdrop')).toContain('background: var(--glass-wash);');
    const pages = readFileSync('src/pages/pages.css', 'utf8');
    expect(rule('.page--team .page-panel', pages)).toContain('background: var(--glass-fill);');
    expect(rule('.page-panel', pages)).toContain('background: var(--color-frame);');
  });

  it('falls back to the solid ink without backdrop-filter and under reduced transparency, last in the file', () => {
    const tail = css.slice(css.lastIndexOf('@supports not ((backdrop-filter: blur(1px)) or (-webkit-backdrop-filter: blur(1px)))'));
    expect(tail).toMatch(/^@supports not[^{]*{\s*\.card,\s*\.first-run__panel,\s*\.video-modal__panel,\s*\.howto__card\s*{\s*background: var\(--glass-solid\);/);
    expect(tail).toMatch(/@media \(prefers-reduced-transparency: reduce\)\s*{\s*\.card,\s*\.first-run__panel,\s*\.video-modal__panel,\s*\.howto__card\s*{\s*background: var\(--glass-solid\);\s*-webkit-backdrop-filter: none;\s*backdrop-filter: none;/);
    expect(tail.match(/\n\.[\w-]+\s*{/g)).toBeNull();
  });

  const glass = ':is(.card, .first-run__panel, .page--team .page-panel)';

  it('keeps the Share buttons yellow: the glass outline skips them (fix round 1)', () => {
    expect(rule(`${glass} .card__button--secondary:not(.page-share__button, [data-id='share'])`)).toContain('border-color: var(--glass-outline);');
    expect(css).not.toMatch(/\.card__button--secondary\s*{\s*border-color: var\(--glass-outline\);/);
    expect(rule('.page-share__button', readFileSync('src/pages/pages.css', 'utf8'))).toContain('border-color: var(--color-title-top);');
  });

  it('lets the Pick a team card scroll when the screen is short (final review)', () => {
    expect(rule('.card.picker')).toContain('overflow-y: auto;');
  });

  it('dims a disabled Previous or Next, and gives the pager its own outline over the glass one (final review)', () => {
    const body = rule('.picker__pager .card__button:disabled');
    expect(body).toContain('opacity: 0.45;');
    expect(body).toContain('cursor: not-allowed;');
    const pager = ":is(.card, .first-run__panel) .team-list .picker__pager .card__button--secondary";
    expect(rule(pager)).toContain('border-color: var(--glass-control-border);');
    expect(css.indexOf(`\n${pager} {`)).toBeGreaterThan(css.indexOf(`${glass} .card__button--secondary:not(`));
  });

  it('keeps both team names on one line with an ellipsis (final review)', () => {
    const body = rule('.picker__nickname,\n.picker__name');
    expect(body).toContain('white-space: nowrap;');
    expect(body).toContain('text-overflow: ellipsis;');
    expect(body).toContain('overflow: hidden;');
  });

  it('dims a primary button on glass that cannot be pressed (fix round 1)', () => {
    const body = rule(`${glass} .card__button:not(.card__button--secondary, .picker__join):disabled`);
    expect(body).toContain('opacity: 0.45;');
    expect(body).toContain('cursor: not-allowed;');
  });

  it('draws the text fields on glass as the mockup: translucent, 46 px, radius 14, white text (fix round 1)', () => {
    for (const selector of [`${glass} .register__field`, `${glass} .email-field`]) {
      const body = rule(selector);
      expect(body, selector).toContain('min-height: 46px;');
      expect(body, selector).toContain('background: var(--glass-field);');
      expect(body, selector).toContain('border: 1px solid var(--glass-field-border);');
      expect(body, selector).toContain('border-radius: var(--radius-row);');
    }
    expect(rule(`${glass} .register__field`)).toContain('color: var(--color-frame-text);');
    expect(rule(`${glass} .email-field__input`)).toContain('color: var(--color-frame-text);');
    expect(rule(`${glass} .email-field__suffix`)).toContain('color: var(--color-muted);');
    expect(tokens['glass-placeholder']).toBe('rgba(255, 255, 255, 0.55)');
    expect(tokens['radius-row']).toBe('14px');
    // The admin page's fields keep the white box.
    expect(rule('.register__field')).toContain('background: #ffffff;');
  });

  it('reserves the team list height from the row height, in the full and the compact layout (fix round 1)', () => {
    const px = (body, property) => Number(body.match(new RegExp(`${property}:\\s*(\\d+)px`))[1]);
    const gap = px(rule('.picker__list'), 'gap');
    // The standalone .picker__row rule (the first match is the shared grid with .picker__head).
    const rowRule = [...css.matchAll(/\n\.picker__row\s*{([^}]*)}/g)].map(([, body]) => body).find((body) => body.includes('padding'));
    const fullRow = 2 * px(rowRule, 'padding') + Number(readFileSync('src/ui/team-list.js', 'utf8').match(/teamTile\(entry, (\d+)/)[1]);
    expect(rule('.team-list .picker__list.is-paged')).toContain(`calc(var(--page-rows, 5) * ${fullRow + gap}px - ${gap}px)`);

    const start = css.indexOf('@media (max-height: 880px) {\n  .first-run__panel:has(.first-run__team)');
    expect(start).toBeGreaterThan(0);
    const compact = css.slice(start);
    const list = ':is(.first-run__team, .card.picker)';
    const inner = (selector) => compact.match(new RegExp(`\\n  ${selector.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}\\s*{([^}]*)}`))[1];
    // Step 3 and the Pick a team card share the compact rows and their reserve (final review).
    const compactRow = 2 * px(inner(`${list} .picker__row`), 'padding') + px(inner(`${list} .picker__row .team-tile`), 'height');
    expect(compactRow).toBe(50);
    expect(inner(`${list} .picker__list.is-paged`)).toContain(`calc(var(--page-rows, 5) * ${compactRow + gap}px - ${gap}px)`);
    expect(px(inner(`${list} .picker__search input`), 'min-height')).toBe(44);
    expect(css).not.toMatch(/max-height: 820px\) {\s*\.first-run__panel:has/);
  });
});
