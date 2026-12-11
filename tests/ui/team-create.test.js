// @vitest-environment jsdom
import { describe, it, expect, beforeEach, afterEach, vi } from 'vitest';
import { config } from '../../shared/config.js';
import { TEAM_ICON_IDS } from '../../shared/team-icons.js';
import { showTeamCreate } from '../../src/ui/team-create.js';
import { CREATE_TEAM_COPY } from '../../src/ui/copy.js';

const flush = () => new Promise((resolve) => setTimeout(resolve, 0));
const CREATED = { id: 't9', name: 'Kelp Crew', nickname: null, icon: 'kelp', color: '#7fca3f', inviteCode: 'K7QM2P' };

let root;
beforeEach(() => {
  root = document.createElement('div');
  document.body.append(root);
});
afterEach(() => root.remove());

const fakeApi = (answer = { status: 201, body: { team: CREATED } }) => ({ createTeam: vi.fn(async () => answer) });
const open = (api, extra = {}) => showTeamCreate(root, { api, teams: config.teams, ...extra });
const pressed = (selector) => [...root.querySelectorAll(selector)].filter((button) => button.getAttribute('aria-pressed') === 'true');
const typeName = (value) => {
  const input = root.querySelector('input[name="name"]');
  input.value = value;
  input.dispatchEvent(new Event('input'));
};
const submit = () => root.querySelector('form').dispatchEvent(new Event('submit', { cancelable: true }));
const errorLine = () => root.querySelector('[data-error="name"]').textContent;

describe('showTeamCreate', () => {
  it('shows the name, the 20 icons and the colours, with one icon and one colour selected', () => {
    open(fakeApi());
    expect(root.querySelector('.card__title').textContent).toBe(CREATE_TEAM_COPY.title);
    expect(root.querySelectorAll('[data-icon]')).toHaveLength(TEAM_ICON_IDS.length);
    expect(root.querySelectorAll('[data-color]')).toHaveLength(config.teams.colors.length);
    expect(pressed('[data-icon]')).toHaveLength(1);
    expect(pressed('[data-color]')).toHaveLength(1);
    expect(root.querySelector('[data-hint="name"]').textContent).toBe(CREATE_TEAM_COPY.nameHint(2, 40));
    expect(root.querySelector('.team-tile')).not.toBeNull();
  });

  it('picks the preselected icon and colour from the random source', () => {
    open(fakeApi(), { random: () => 0.999 });
    expect(pressed('[data-icon]')[0].dataset.icon).toBe(TEAM_ICON_IDS.at(-1));
    expect(pressed('[data-color]')[0].dataset.color).toBe(config.teams.colors.at(-1));
  });

  it('refuses a one-character name and sends nothing', async () => {
    const api = fakeApi();
    open(api);
    typeName(' K ');
    submit();
    await flush();
    expect(errorLine()).toBe(CREATE_TEAM_COPY.nameError(2, 40));
    expect(api.createTeam).not.toHaveBeenCalled();
  });

  it('says when another team has the name', async () => {
    open(fakeApi({ status: 409, body: { error: 'name-taken' } }));
    typeName('Kelp Crew');
    submit();
    await flush();
    expect(errorLine()).toBe(CREATE_TEAM_COPY.nameTaken);
  });

  it('says it did not work when the server is out of reach', async () => {
    open(fakeApi({ status: 0, body: null }));
    typeName('Kelp Crew');
    submit();
    await flush();
    expect(root.querySelector('[data-error="form"]').textContent).toBe(CREATE_TEAM_COPY.failed);
  });

  it('sends the clean name with the chosen icon and colour and resolves the team', async () => {
    const api = fakeApi();
    const shown = open(api);
    root.querySelector('[data-icon="kelp"]').click();
    root.querySelector(`[data-color="${config.teams.colors[2]}"]`).click();
    expect(pressed('[data-icon]').map((button) => button.dataset.icon)).toEqual(['kelp']);
    typeName('  Kelp   Crew ');
    submit();
    await expect(shown).resolves.toEqual({ team: CREATED });
    expect(api.createTeam).toHaveBeenCalledWith({ name: 'Kelp Crew', icon: 'kelp', color: config.teams.colors[2] });
    expect(root.querySelector('.card-backdrop')).toBeNull();
  });

  it('resolves { team: null } when the player is in a team already, and null on Back or Escape', async () => {
    const inTeam = open(fakeApi({ status: 400, body: { error: 'in-team' } }));
    typeName('Kelp Crew');
    submit();
    await expect(inTeam).resolves.toEqual({ team: null });
    const back = open(fakeApi());
    root.querySelector('[data-action="back"]').click();
    await expect(back).resolves.toBeNull();
    const escaped = open(fakeApi());
    document.dispatchEvent(new KeyboardEvent('keydown', { code: 'Escape' }));
    await expect(escaped).resolves.toBeNull();
  });

  it('words the card exactly', () => {
    expect(CREATE_TEAM_COPY.name).toBe('Team name');
    expect(CREATE_TEAM_COPY.nameHint(2, 40)).toBe('2 to 40 characters. You become its captain.');
    expect(CREATE_TEAM_COPY.nameError(2, 40)).toBe('Use 2 to 40 characters.');
    expect(CREATE_TEAM_COPY.nameTaken).toBe('Another team already has that name.');
    expect(CREATE_TEAM_COPY.failed).toBe('That did not work. Try again in a moment.');
    expect([CREATE_TEAM_COPY.icon, CREATE_TEAM_COPY.color, CREATE_TEAM_COPY.create, CREATE_TEAM_COPY.back]).toEqual(['Icon', 'Color', 'Create', 'Back']);
  });
});
