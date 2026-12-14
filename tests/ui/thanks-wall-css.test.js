// jsdom applies no CSS, so this reads the wall's rules from src/styles.css. Show more once showed
// on an empty board because display: block beat the hidden attribute, and the wall once drew under
// the HUD and the sound pill (z-index 5) with its X unreachable.
import { describe, it, expect } from 'vitest';
import { readFileSync } from 'node:fs';

const css = readFileSync('src/styles.css', 'utf8').replace(/\/\*[\s\S]*?\*\//g, '');
const rule = (selector) => css.match(new RegExp(`(?:^|\\n)${selector.replace(/[.[\]=]/g, '\\$&')}\\s*{([^}]*)}`))?.[1] ?? '';

describe('the thank-you wall styles', () => {
  it('Show more stays hidden when the attribute says so', () => {
    expect(rule('.thanks-wall__more[hidden]')).toMatch(/display:\s*none/);
  });

  it('the layer sits at z-index 3, under the sound corner (5)', () => {
    expect(rule('.card-backdrop--thanks-wall')).toMatch(/z-index:\s*3\b/);
  });

  it('the X is set below the sound pill', () => {
    expect(rule('.thanks-wall__close')).toMatch(/margin-top:\s*\d+px/);
  });
});
