// @vitest-environment jsdom
import { describe, it, expect, vi, afterEach } from 'vitest';
import { config } from '../../shared/config.js';
import { createFirstRunShell } from '../../src/ui/first-run.js';
import { showWelcome } from '../../src/ui/first-run-welcome.js';
import { FIRST_RUN_COPY } from '../../src/ui/copy.js';

let root;
let shell;
afterEach(() => {
  shell?.close();
  root?.remove();
});

const TEAM = { id: 't1', name: 'DM Argentina', nickname: 'Los Gauchos', icon: 'compass', color: '#fce500' };

function open(current = 'en', invited = null) {
  root = document.createElement('div');
  document.body.append(root);
  shell = createFirstRunShell(root, { doc: document });
  const pending = showWelcome(shell, { current, languages: config.languages, invited, config, doc: document });
  return pending;
}

const text = () => root.textContent;

describe('showWelcome', () => {
  it('shows the goal, the language question and the three names in config order, the current one pressed', () => {
    open('es');
    expect(text()).toContain(FIRST_RUN_COPY.welcome.goal);
    expect(text()).toContain(FIRST_RUN_COPY.welcome.language);
    const buttons = [...root.querySelectorAll('.first-run__language')];
    expect(buttons.map((b) => b.textContent)).toEqual(['English', 'Español', 'Português']);
    expect(buttons.map((b) => b.getAttribute('aria-pressed'))).toEqual(['false', 'true', 'false']);
    expect(text()).toContain('1 of 4');
    expect(root.querySelector('.team-tile')).toBeNull();
    expect(root.querySelector('.first-run__logo').getAttribute('src')).toBe(config.brand.gameLogo);
    expect(root.querySelector('[role=dialog]').getAttribute('aria-labelledby')).toBe(root.querySelector('.first-run__lead').id);
  });

  it('Start is focused and resolves start', async () => {
    const shown = open();
    const start = root.querySelector('[data-action="start"]');
    expect(document.activeElement).toBe(start);
    expect(start.textContent).toBe(FIRST_RUN_COPY.welcome.start);
    start.click();
    await expect(shown).resolves.toEqual({ action: 'start' });
  });

  it('another language resolves language with its code', async () => {
    const shown = open('en');
    root.querySelector('[data-code="pt-BR"]').click();
    await expect(shown).resolves.toEqual({ action: 'language', code: 'pt-BR' });
  });

  it('the current language resolves nothing', async () => {
    const shown = open('en');
    const settled = vi.fn();
    shown.then(settled);
    root.querySelector('[data-code="en"]').click();
    await Promise.resolve();
    await Promise.resolve();
    expect(settled).not.toHaveBeenCalled();
  });

  it('Log in resolves login', async () => {
    const shown = open();
    expect(text()).toContain(FIRST_RUN_COPY.welcome.already);
    root.querySelector('[data-action="login"]').click();
    await expect(shown).resolves.toEqual({ action: 'login' });
  });

  it('with an invite, names the team with its tile above the goal', () => {
    open('en', TEAM);
    const tile = root.querySelector('.team-tile');
    expect(tile).not.toBeNull();
    expect(text()).toContain('Los Gauchos invited you to their team.');
    const lead = [...root.querySelectorAll('.first-run__lead')];
    expect(lead[0].textContent).toBe(FIRST_RUN_COPY.welcome.invited(TEAM));
    expect(lead[1].textContent).toBe(FIRST_RUN_COPY.welcome.goal);
    expect(root.querySelector('[role=dialog]').getAttribute('aria-labelledby')).toBe(`${lead[0].id} ${lead[1].id}`);
    expect(tile.compareDocumentPosition(root.querySelector('.first-run__languages')) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy();
  });

  it('Escape is ignored', async () => {
    const shown = open();
    const settled = vi.fn();
    shown.then(settled);
    document.dispatchEvent(new KeyboardEvent('keydown', { code: 'Escape', key: 'Escape', bubbles: true }));
    await Promise.resolve();
    expect(settled).not.toHaveBeenCalled();
    expect(root.querySelector('.first-run')).not.toBeNull();
  });
});
