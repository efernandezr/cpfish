// @vitest-environment jsdom
import { describe, it, expect, vi, afterEach } from 'vitest';
import { config } from '../../shared/config.js';
import { createAccountForm } from '../../src/ui/account-form.js';
import { ACCOUNT_COPY } from '../../src/ui/copy.js';

const domain = config.accounts.allowedDomains[0];
const PLAYER = { id: 'p1', name: 'Ana Silva', email: `ana.silva@${domain}`, role: 'player', hidden: false };
const flush = () => new Promise((resolve) => setTimeout(resolve, 0));

let host;
afterEach(() => host?.remove());

function make(answer = { status: 201, body: { player: PLAYER } }, options = {}) {
  const api = { login: vi.fn(async () => answer), register: vi.fn(async () => answer) };
  const onDone = vi.fn();
  const form = createAccountForm({ api, config, onDone, ...options });
  host = document.createElement('div');
  document.body.append(host);
  host.append(form.element);
  return { api, onDone, form };
}
const q = (selector) => host.querySelector(selector);
const fill = ({ local, password, name }) => {
  q('.email-field__input').value = local;
  q('.email-field__input').dispatchEvent(new Event('input'));
  if (password !== undefined) q('input[name="password"]').value = password;
  if (name !== undefined) q('input[name="name"]').value = name;
};
const submit = () => q('form').dispatchEvent(new Event('submit', { cancelable: true }));
const visibleLabels = () => [...host.querySelectorAll('.register__label')].filter((label) => !label.closest('[hidden]')).map((label) => label.textContent);

describe('createAccountForm', () => {
  it('register view asks name, work email, password in that order with the plain labels and hints', () => {
    make();
    expect(visibleLabels()).toEqual(['Your name', 'Work email', 'Password']);
    const order = [...host.querySelectorAll('input')].map((input) => input.name || 'email');
    expect(order).toEqual(['name', 'email', 'password']);
    expect(q('[data-hint="name"]').textContent).toBe('This is how the scoreboard shows you.');
    expect(q('[data-hint="password"]').textContent).toBe('Make up a new one just for this game. 8 characters or more.');
    expect(q('[data-only="login"]').hidden).toBe(true);
  });

  it('submit says Create my player', () => {
    const { form } = make();
    expect(q('[type="submit"]').textContent).toBe('Create my player');
    form.setView('login');
    expect(q('[type="submit"]').textContent).toBe(ACCOUNT_COPY.logIn);
  });

  it('a taken email moves to Log in with the email kept and says so', async () => {
    const views = [];
    const { onDone } = make({ status: 409, body: { error: 'email-taken' } }, { onViewChange: (view) => views.push(view) });
    fill({ local: 'ana.silva', password: 'sea-turtle-42', name: 'Ana Silva' });
    submit();
    await flush();
    expect(views).toEqual(['register', 'login']);
    expect(q('[data-error="email"]').textContent).toBe('That email already has a player. Type its password to log in.');
    expect(q('.email-field__input').getAttribute('aria-invalid')).not.toBe('true');
    expect(q('.email-field__input').value).toBe('ana.silva');
    expect(q('[type="submit"]').textContent).toBe(ACCOUNT_COPY.logIn);
    expect(q('[data-only="register"]').hidden).toBe(true);
    expect(q('input[name="password"]').value).toBe('');
    expect(document.activeElement).toBe(q('input[name="password"]'));
    expect(onDone).not.toHaveBeenCalled();
  });

  it('login view asks email and password and resolves the player', async () => {
    const { api, onDone } = make({ status: 200, body: { player: PLAYER } }, { view: 'login' });
    expect(visibleLabels()).toEqual(['Work email', 'Password']);
    expect(q('[data-only="login"]').hidden).toBe(false);
    fill({ local: 'ana.silva', password: 'sea-turtle-42' });
    submit();
    await flush();
    expect(api.login).toHaveBeenCalledWith({ email: `ana.silva@${domain}`, password: 'sea-turtle-42' });
    expect(onDone).toHaveBeenCalledWith({ player: PLAYER });
  });

  it('registers with the cleaned name and calls onDone', async () => {
    const { api, onDone } = make();
    fill({ local: 'ana.silva', password: 'sea-turtle-42', name: '  Ana   Silva ' });
    submit();
    await flush();
    expect(api.register).toHaveBeenCalledWith({ email: `ana.silva@${domain}`, password: 'sea-turtle-42', name: 'Ana Silva' });
    expect(onDone).toHaveBeenCalledWith({ player: PLAYER });
  });

  it('values never include the password', () => {
    const { form } = make();
    fill({ local: 'ana.silva', password: 'sea-turtle-42', name: 'Ana Silva' });
    expect(form.values()).toEqual({ name: 'Ana Silva', local: 'ana.silva' });
  });

  it('restore fills name and email', () => {
    const { form } = make();
    form.restore({ name: 'Ana Silva', local: 'ana.silva' });
    expect(q('input[name="name"]').value).toBe('Ana Silva');
    expect(q('.email-field__input').value).toBe('ana.silva');
  });

  it('loginOnly pins the login view', () => {
    const { form } = make(undefined, { loginOnly: true });
    form.setView('register');
    expect(q('[data-only="register"]').hidden).toBe(true);
  });
});
