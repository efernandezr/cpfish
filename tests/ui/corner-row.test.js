// Task 8b (Enrique, 2026-12-13): the language pill overlapped the sound pill when the sound mode
// had a long name or the chip showed. Both pills now mount into one fixed flex row, so neither
// carries a fixed offset of its own. jsdom applies no CSS, so this reads src/styles.css.
import { describe, it, expect } from 'vitest';
import { readFileSync } from 'node:fs';

const css = readFileSync('src/styles.css', 'utf8').replace(/\/\*[\s\S]*?\*\//g, '');
const rule = (selector) => css.match(new RegExp(`(?:^|\\n)${selector.replace(/[.>]/g, '\\$&')}\\s*{([^}]*)}`))?.[1] ?? '';

describe('the top right corner row', () => {
  it('is one fixed flex row with a gap, letting the pointer through', () => {
    const row = rule('.corner');
    expect(row).toMatch(/position:\s*fixed/);
    expect(row).toMatch(/display:\s*flex/);
    expect(row).toMatch(/gap:\s*12px/);
    expect(row).toMatch(/pointer-events:\s*none/);
    expect(rule('.corner > .language')).toMatch(/pointer-events:\s*auto/);
  });

  it('leaves the language pill and the sound pill without a fixed position of their own', () => {
    expect(css).not.toMatch(/\.title-screen\s*>\s*\.language/);
    expect(rule('.sound')).not.toMatch(/position:\s*fixed/);
    expect(rule('.sound')).not.toMatch(/right:/);
    expect(rule('.language')).not.toMatch(/position:\s*fixed/);
  });
});
