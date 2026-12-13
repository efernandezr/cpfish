// @vitest-environment jsdom
import { describe, it, expect, vi, afterEach } from 'vitest';
import { config } from '../../shared/config.js';
import { createFirstRunShell } from '../../src/ui/first-run.js';
import { showWelcome } from '../../src/ui/first-run-welcome.js';
import { FIRST_RUN_COPY } from '../../src/ui/copy.js';
import { setLanguage, DICTIONARIES } from '../../src/ui/lang/index.js';

let root;
let shell;
afterEach(() => {
  shell?.close();
  root?.remove();
  setLanguage('en');
});

const TEAM = { id: 't1', name: 'DM Argentina', nickname: 'Los Gauchos', icon: 'compass', color: '#fce500' };

function open(current = 'en', invited = null, onLanguage = undefined) {
  root = document.createElement('div');
  document.body.append(root);
  shell = createFirstRunShell(root, { doc: document });
  const pending = showWelcome(shell, { current, languages: config.languages, invited, config, onLanguage, doc: document });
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

  it('another language calls onLanguage with its code and the step stays open', async () => {
    const onLanguage = vi.fn();
    const shown = open('en', null, onLanguage);
    const settled = vi.fn();
    shown.then(settled);
    root.querySelector('[data-code="pt-BR"]').click();
    await Promise.resolve();
    expect(onLanguage).toHaveBeenCalledWith('pt-BR');
    expect(settled).not.toHaveBeenCalled();
    expect(root.querySelector('.first-run__welcome')).not.toBeNull();
  });

  it('a live switch redraws the step in place: the words, the pressed button, the progress line, the focus kept', async () => {
    const shown = open('en', TEAM, (code) => setLanguage(code));
    const es = DICTIONARIES.es;
    const spanish = root.querySelector('[data-code="es"]');
    spanish.focus();
    spanish.click();
    expect(root.querySelector('.first-run__welcome')).not.toBeNull();
    expect(text()).toContain(es['firstRun.welcome.goal']);
    expect(text()).toContain(es['firstRun.welcome.language']);
    expect(root.querySelector('[data-action="start"]').textContent).toBe(es['firstRun.welcome.start']);
    expect(root.querySelector('[data-action="login"]').textContent).toBe(es['firstRun.welcome.logIn']);
    expect(root.querySelector('.first-run__already').textContent).toContain(es['firstRun.welcome.already']);
    expect(root.querySelector('.first-run__invited .first-run__lead').textContent).toBe(FIRST_RUN_COPY.welcome.invited(TEAM));
    const buttons = [...root.querySelectorAll('.first-run__language')];
    expect(buttons.map((b) => b.getAttribute('aria-pressed'))).toEqual(['false', 'true', 'false']);
    expect(root.querySelector('.first-run__count').textContent).toBe(FIRST_RUN_COPY.progress(1, 4));
    expect(document.activeElement).toBe(spanish);
    // Spanish is current now: a second click does nothing; English switches back.
    root.querySelector('[data-code="en"]').click();
    expect(root.querySelector('[data-action="start"]').textContent).toBe(DICTIONARIES.en['firstRun.welcome.start']);
    root.querySelector('[data-action="start"]').click();
    await expect(shown).resolves.toEqual({ action: 'start' });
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
