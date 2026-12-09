// The UI root (#ui) lets the pointer through to the tank (pointer-events: none), so every layer with
// buttons on it takes the pointer back. The intro layer missed it once: Skip intro and Play showed
// but a click fell through to the canvas (Enrique, 2026-10-05). jsdom applies no CSS, so this reads
// the rule from src/styles.css.
import { describe, it, expect } from 'vitest';
import { readFileSync } from 'node:fs';

const css = readFileSync('src/styles.css', 'utf8').replace(/\/\*[\s\S]*?\*\//g, '');
const rule = (selector) => css.match(new RegExp(`(?:^|\\n)${selector.replace('.', '\\.')}\\s*{([^}]*)}`))?.[1] ?? '';

describe('the intro layer and the pointer', () => {
  it('the UI root lets the pointer through to the tank', () => {
    expect(rule('#ui')).toMatch(/pointer-events:\s*none/);
  });

  it('the intro layer takes the pointer back, so Skip intro and Play can be clicked', () => {
    expect(rule('.intro')).toMatch(/pointer-events:\s*auto/);
  });
});
