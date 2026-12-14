// @vitest-environment jsdom
import { describe, it, expect, afterEach } from 'vitest';
import { readFileSync } from 'node:fs';
import { config } from '../../shared/config.js';

// Back from the team page (2026-12-14): index.html paints the plain loading layer before the
// bundle runs, from the same key the team page writes and src/main.js removes.
const html = readFileSync('index.html', 'utf8');
const early = html.match(/<script>\s*try \{\s*if \(sessionStorage[\s\S]*?<\/script>/)[0].replace(/<\/?script>/g, '');

afterEach(() => {
  sessionStorage.clear();
  document.body.innerHTML = '';
});

function run() {
  document.body.innerHTML = '<div id="loading" class="loading"></div>';
  new Function(early)();
  return document.getElementById('loading').classList.contains('is-quick');
}

describe('index.html, the quick return', () => {
  it('reads the key from the config', () => {
    expect(early).toContain(`'${config.net.storageKeys.quickReturn}'`);
  });

  it('paints the plain layer only when the tab is marked, and leaves the mark for main.js', () => {
    expect(run()).toBe(false);
    sessionStorage.setItem(config.net.storageKeys.quickReturn, '1');
    expect(run()).toBe(true);
    expect(sessionStorage.getItem(config.net.storageKeys.quickReturn)).toBe('1');
  });

  it('hides the banner, the shade and the bar in that state', () => {
    for (const part of ['art', 'shade', 'bottom']) expect(html).toContain(`.loading.is-quick .loading__${part}`);
  });
});
