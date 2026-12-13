// @vitest-environment jsdom
import { describe, it, expect, vi, afterEach } from 'vitest';
import { config } from '../../shared/config.js';
import { createFirstRunShell } from '../../src/ui/first-run.js';
import { showYou } from '../../src/ui/first-run-you.js';
import { ACCOUNT_COPY, FIRST_RUN_COPY } from '../../src/ui/copy.js';
import { setLanguage, DICTIONARIES } from '../../src/ui/lang/index.js';

const domain = config.accounts.allowedDomains[0];
const PLAYER = { id: 'p1', name: 'Ana Silva', email: `ana.silva@${domain}`, role: 'player', hidden: false };

let root;
let shell;
afterEach(() => {
  shell?.close();
  root?.remove();
  setLanguage('en');
});

function open(options = {}, answer = { status: 201, body: { player: PLAYER } }) {
  root = document.createElement('div');
  document.body.append(root);
  shell = createFirstRunShell(root, { doc: document });
  const api = { login: vi.fn(async () => answer), register: vi.fn(async () => answer) };
  const pending = showYou(shell, { api, config, doc: document, ...options });
  return { api, pending };
}
const q = (selector) => root.querySelector(selector);
const fill = ({ local, password, name }) => {
  q('.email-field__input').value = local;
  q('.email-field__input').dispatchEvent(new Event('input'));
  if (password !== undefined) q('input[name="password"]').value = password;
  if (name !== undefined) q('input[name="name"]').value = name;
};

describe('showYou', () => {
  it('shows 2 of 4 and focuses the name field', () => {
    open();
    expect(root.textContent).toContain('2 of 4');
    expect(q('.first-run__title').textContent).toBe(ACCOUNT_COPY.title);
    expect(document.activeElement).toBe(q('input[name="name"]'));
    expect(q('[role=dialog]').getAttribute('aria-labelledby')).toBe(q('.first-run__title').id);
    expect(q('.first-run__already').textContent).toBe(`${FIRST_RUN_COPY.you.already} ${FIRST_RUN_COPY.you.logIn}`);
  });

  it('registers and resolves the player', async () => {
    const { api, pending } = open();
    fill({ local: 'ana.silva', password: 'sea-turtle-42', name: 'Ana Silva' });
    q('form').dispatchEvent(new Event('submit', { cancelable: true }));
    await expect(pending).resolves.toEqual({ player: PLAYER });
    expect(api.register).toHaveBeenCalledWith({ email: `ana.silva@${domain}`, password: 'sea-turtle-42', name: 'Ana Silva' });
  });

  it('Already played? Log in switches to the email and password and focuses the email', () => {
    open();
    q('[data-action="login"]').click();
    expect(q('[data-only="register"]').hidden).toBe(true);
    expect(document.activeElement).toBe(q('.email-field__input'));
    expect(q('[type="submit"]').textContent).toBe(ACCOUNT_COPY.logIn);
    expect(q('.first-run__already').hidden).toBe(true);
  });

  it('Back and Escape resolve back with the name and the email, not the password', async () => {
    const first = open();
    fill({ local: 'ana.silva', password: 'sea-turtle-42', name: 'Ana Silva' });
    q('[data-action="back"]').click();
    const result = await first.pending;
    expect(result).toEqual({ back: true, draft: { name: 'Ana Silva', local: 'ana.silva' } });
    shell.close();
    root.remove();

    const second = open();
    fill({ local: 'ana', name: 'Ana' });
    document.dispatchEvent(new KeyboardEvent('keydown', { code: 'Escape', key: 'Escape' }));
    await expect(second.pending).resolves.toEqual({ back: true, draft: { name: 'Ana', local: 'ana' } });
  });

  it('a draft comes back on the fields', () => {
    open({ draft: { name: 'Ana Silva', local: 'ana.silva' } });
    expect(q('input[name="name"]').value).toBe('Ana Silva');
    expect(q('.email-field__input').value).toBe('ana.silva');
    expect(q('input[name="password"]').value).toBe('');
  });
});

describe('showYou, a language change', () => {
  it('redraws the words in place and keeps the typed values, the error and the focus', async () => {
    const { api } = open();
    fill({ local: 'ana.silva', password: 'short', name: 'Ana Silva' });
    q('[type="submit"]').click();
    await Promise.resolve();
    expect(api.register).not.toHaveBeenCalled();
    const password = q('input[name="password"]');
    expect(document.activeElement).toBe(password);
    setLanguage('es');
    const es = DICTIONARIES.es;
    expect(q('.first-run__title').textContent).toBe(es['account.title']);
    expect(q('[data-action="back"]').textContent).toBe(es['account.back']);
    expect(q('.first-run__already').textContent).toBe(`${es['firstRun.you.already']} ${es['firstRun.you.logIn']}`);
    expect(q('label[for$="-name"]').textContent).toBe(es['account.nameLabel']);
    expect(q('[type="submit"]').textContent).toBe(ACCOUNT_COPY.continue);
    expect(q('[data-error="password"]').textContent).toBe(DICTIONARIES.es.accountPasswordError.replace('{min}', String(config.accounts.passwordMin)).replace('{max}', String(config.accounts.passwordMax)));
    expect(q('input[name="name"]').value).toBe('Ana Silva');
    expect(q('.email-field__input').value).toBe('ana.silva');
    expect(password.value).toBe('short');
    expect(document.activeElement).toBe(password);
    expect(root.textContent).toContain(FIRST_RUN_COPY.progress(2, 4));
  });
});
