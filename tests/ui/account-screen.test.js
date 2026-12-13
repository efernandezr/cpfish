// @vitest-environment jsdom
import { describe, it, expect, beforeEach, afterEach, vi } from 'vitest';
import { config } from '../../shared/config.js';
import { showAccountScreen } from '../../src/ui/account-screen.js';
import { ACCOUNT_COPY, accountPasswordHint, registerNameError, emailLocalError } from '../../src/ui/copy.js';

const domain = config.accounts.allowedDomains[0];
const PLAYER = { id: 'p1', name: 'Ana Silva', email: `ana.silva@${domain}`, role: 'player', hidden: false };
const flush = () => new Promise((resolve) => setTimeout(resolve, 0));

let root;
beforeEach(() => {
  root = document.createElement('div');
  document.body.append(root);
});
afterEach(() => root.remove());

function fakeApi(answer = { status: 200, body: { player: PLAYER } }) {
  return { login: vi.fn(async () => answer), register: vi.fn(async () => answer) };
}
const open = (api, options = {}) => showAccountScreen(root, { api, config, ...options });
const tab = (view) => root.querySelector(`[role="tab"][data-view="${view}"]`);
const fill = ({ local, password, name }) => {
  const input = root.querySelector('.email-field__input');
  input.value = local;
  input.dispatchEvent(new Event('input'));
  if (password !== undefined) root.querySelector('input[name="password"]').value = password;
  if (name !== undefined) root.querySelector('input[name="name"]').value = name;
};
const submit = () => root.querySelector('form').dispatchEvent(new Event('submit', { cancelable: true }));
const error = (field) => root.querySelector(`[data-error="${field}"]`).textContent;

describe('showAccountScreen', () => {
  it('opens on Log in with the work email, the fixed domain, the password and the support line', () => {
    open(fakeApi());
    expect(root.querySelector('.card__title').textContent).toBe(ACCOUNT_COPY.title);
    expect(tab('login').getAttribute('aria-selected')).toBe('true');
    expect(root.querySelector('.email-field__suffix').textContent).toBe(`@${domain}`);
    expect(document.activeElement).toBe(root.querySelector('.email-field__input'));
    expect(root.querySelector('[data-only="register"]').hidden).toBe(true);
    expect(root.querySelector('.account__forgot').textContent).toBe(`${ACCOUNT_COPY.forgot} ${ACCOUNT_COPY.forgotLink}`);
    expect(root.querySelector('.account__forgot a')).toBeNull();
    expect(root.querySelector('[type="submit"]').textContent).toBe(ACCOUNT_COPY.logIn);
  });

  it('links the support line to the organizer email by mailto when the server names one', () => {
    const organizer = `organizer@${config.accounts.allowedDomains[0]}`;
    open(fakeApi(), { supportEmail: organizer });
    expect(root.querySelector('.account__forgot a').getAttribute('href')).toBe(`mailto:${organizer}`);
  });

  it('logs in with the full address and resolves the player', async () => {
    const api = fakeApi();
    const shown = open(api);
    fill({ local: 'ana.silva@elsewhere.invalid', password: 'sea-turtle-42' });
    submit();
    await expect(shown).resolves.toEqual({ player: PLAYER });
    expect(api.login).toHaveBeenCalledWith({ email: `ana.silva@${domain}`, password: 'sea-turtle-42' });
    expect(root.querySelector('.card-backdrop')).toBeNull();
  });

  it('stays open on wrong credentials and on a server out of reach', async () => {
    const api = fakeApi({ status: 401, body: { error: 'credentials' } });
    open(api);
    fill({ local: 'ana.silva', password: 'wrong-one' });
    submit();
    await flush();
    expect(error('password')).toBe(ACCOUNT_COPY.credentials);
    api.login.mockResolvedValue({ status: 0, body: null });
    submit();
    await flush();
    expect(error('form')).toBe(ACCOUNT_COPY.offline);
    expect(root.querySelector('.card-backdrop')).not.toBeNull();
  });

  it('registers with email, password and display name, the hints under the fields', async () => {
    const api = fakeApi({ status: 201, body: { player: PLAYER } });
    const shown = open(api);
    tab('register').click();
    expect(root.querySelector('[data-only="register"]').hidden).toBe(false);
    expect(root.querySelector('[data-hint="password"]').textContent).toBe(accountPasswordHint(8, 72));
    expect(root.querySelector('[type="submit"]').textContent).toBe('Create my player');
    expect(root.querySelector('[data-hint="password"]').textContent).toBe('Make up a new one just for this game. 8 characters or more.');
    expect(root.querySelector('[data-hint="name"]').textContent).toBe('This is how the scoreboard shows you.');
    const labels = [...root.querySelectorAll('.register__label')].filter((label) => !label.closest('[hidden]')).map((label) => label.textContent);
    expect(labels).toEqual(['Your name', ACCOUNT_COPY.emailLabel, ACCOUNT_COPY.passwordLabel]);
    fill({ local: 'ana.silva', password: 'sea-turtle-42', name: '  Ana   Silva ' });
    submit();
    await expect(shown).resolves.toEqual({ player: PLAYER });
    expect(api.register).toHaveBeenCalledWith({ email: `ana.silva@${domain}`, password: 'sea-turtle-42', name: 'Ana Silva' });
  });

  it('checks the fields before calling the server', async () => {
    const api = fakeApi();
    open(api, { tab: 'register' });
    fill({ local: '.ana', password: 'sea-turtle-42', name: 'Ana' });
    submit();
    expect(error('email')).toBe(emailLocalError(domain));
    expect(root.querySelector('.email-field').classList.contains('is-invalid')).toBe(true);
    fill({ local: 'ana', password: 'short', name: 'Ana' });
    submit();
    expect(error('password')).toMatch(/8 to 72/);
    fill({ local: 'ana', password: 'long-enough-1', name: '   ' });
    submit();
    expect(error('name')).toBe(registerNameError(40));
    expect(api.register).not.toHaveBeenCalled();
  });

  it('moves a taken email to Log in with the email kept and says so under the email field', async () => {
    open(fakeApi({ status: 409, body: { error: 'email-taken' } }), { tab: 'register' });
    fill({ local: 'ana.silva', password: 'sea-turtle-42', name: 'Ana Silva' });
    submit();
    await flush();
    expect(error('email')).toBe(ACCOUNT_COPY.emailTaken);
    expect(tab('login').getAttribute('aria-selected')).toBe('true');
    expect(root.querySelector('.email-field__input').value).toBe('ana.silva');
    expect(root.querySelector('input[name="password"]').value).toBe('');
    expect(root.querySelector('[data-only="register"]').hidden).toBe(true);
  });

  it('closes on Back or Escape, and hides Register for the admin page', async () => {
    const back = open(fakeApi());
    root.querySelector('[data-action="back"]').click();
    await expect(back).resolves.toBeNull();
    const escaped = open(fakeApi(), { loginOnly: true });
    expect(tab('register')).toBeNull();
    document.dispatchEvent(new KeyboardEvent('keydown', { code: 'Escape' }));
    await expect(escaped).resolves.toBeNull();
  });
});
