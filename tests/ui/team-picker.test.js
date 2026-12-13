// @vitest-environment jsdom
import { describe, it, expect, beforeEach, afterEach, vi } from 'vitest';
import { config } from '../../shared/config.js';
import { showTeamPicker } from '../../src/ui/team-picker.js';
import { PICK_COPY, CREATE_TEAM_COPY } from '../../src/ui/copy.js';

const flush = () => new Promise((resolve) => setTimeout(resolve, 0));
const team = (id, name, nickname, extra = {}) => ({ id, name, nickname, icon: 'compass', color: '#eb8200', members: 12, finishers: 7, full: false, ...extra });
const ROWS = [team('t1', 'DM Argentina', 'Los Gauchos'), team('t2', 'Drupal', null, { members: 20, full: true })];

let root;
beforeEach(() => {
  root = document.createElement('div');
  document.body.append(root);
});
afterEach(() => root.remove());

function fakeApi(rows = ROWS, joinAnswer = { status: 200, body: { team: ROWS[0] } }) {
  return { teams: vi.fn(async () => ({ status: 200, body: { rows } })), join: vi.fn(async () => joinAnswer) };
}
const open = (api) => showTeamPicker(root, { api, teams: config.teams, maxMembers: 20 });
const rowsShown = () => [...root.querySelectorAll('.picker__row')].map((row) => row.querySelector('.picker__nickname').textContent);

describe('showTeamPicker', () => {
  it('lists every team with its tile, both names, members of the cap, finishers and Join or Full', async () => {
    open(fakeApi());
    expect(root.querySelector('.picker__status').textContent).toBe(PICK_COPY.loading);
    await flush();
    expect(root.querySelector('.card__title').textContent).toBe(PICK_COPY.title);
    expect(root.querySelector('.picker__intro').textContent).toBe(PICK_COPY.intro);
    const [gauchos, drupal] = root.querySelectorAll('.picker__row');
    expect(gauchos.querySelector('.team-tile').style.width).toBe('44px');
    expect(gauchos.querySelector('.picker__name').textContent).toBe('DM Argentina');
    expect([...gauchos.querySelectorAll('.picker__num')].map((cell) => cell.textContent)).toEqual(['12 of 20', '7 finished']);
    expect(gauchos.querySelector('.picker__join').disabled).toBe(false);
    expect(drupal.querySelector('.picker__nickname').textContent).toBe('Drupal');
    expect(drupal.querySelector('.picker__name').textContent).toBe(PICK_COPY.noNickname);
    expect(drupal.querySelector('.picker__join').textContent).toBe(PICK_COPY.full);
    expect(drupal.querySelector('.picker__join').disabled).toBe(true);
    expect(root.querySelector('.picker__search').hidden).toBe(true);
  });

  it('joins a team and resolves it', async () => {
    const api = fakeApi();
    const shown = open(api);
    await flush();
    root.querySelector('.picker__join').click();
    await expect(shown).resolves.toEqual({ team: ROWS[0] });
    expect(api.join).toHaveBeenCalledWith('t1');
  });

  it('searches over both names once there are more than 12 teams', async () => {
    const many = Array.from({ length: 13 }, (_, i) => team(`t${i}`, `Team ${i}`, i === 3 ? 'Los Gauchos' : null));
    open(fakeApi(many));
    await flush();
    const search = root.querySelector('.picker__search');
    expect(search.hidden).toBe(false);
    search.querySelector('input').value = '  gauch';
    search.querySelector('input').dispatchEvent(new Event('input'));
    expect(rowsShown()).toEqual(['Los Gauchos']);
    search.querySelector('input').value = 'team 1';
    search.querySelector('input').dispatchEvent(new Event('input'));
    expect(rowsShown()).toEqual(['Team 1', 'Team 10', 'Team 11', 'Team 12']);
    search.querySelector('input').value = 'nothing like it';
    search.querySelector('input').dispatchEvent(new Event('input'));
    expect(root.querySelector('.picker__list .picker__empty').textContent).toBe(PICK_COPY.noMatch);
  });

  it('says when there are no teams yet', async () => {
    open(fakeApi([]));
    await flush();
    expect(root.querySelector('.picker__status').textContent).toBe(PICK_COPY.empty);
    expect(PICK_COPY.empty).toBe('No teams yet. Create the first one.');
  });

  it('Create a team opens the create card, and a created team resolves the picker with it', async () => {
    const created = { id: 't9', name: 'Kelp Crew', nickname: null, icon: 'kelp', color: '#7fca3f', inviteCode: 'K7QM2P' };
    const api = { ...fakeApi(), createTeam: vi.fn(async () => ({ status: 201, body: { team: created } })) };
    const shown = open(api);
    await flush();
    const create = root.querySelector('[data-action="create"]');
    expect(create.textContent).toBe(PICK_COPY.create);
    create.click();
    const card = root.querySelector('.team-create');
    expect(card.querySelector('.card__title').textContent).toBe(CREATE_TEAM_COPY.title);
    expect(root.querySelector('.picker').closest('.card-backdrop').style.display).toBe('none');
    // Escape belongs to the create card while it is open: back to the list, the picker stays.
    document.dispatchEvent(new KeyboardEvent('keydown', { code: 'Escape' }));
    await flush();
    expect(root.querySelector('.team-create')).toBeNull();
    expect(root.querySelector('.picker').closest('.card-backdrop').style.display).toBe('');
    root.querySelector('[data-action="create"]').click();
    const input = root.querySelector('.team-create input[name="name"]');
    input.value = 'Kelp Crew';
    root.querySelector('.team-create').dispatchEvent(new Event('submit', { cancelable: true }));
    await expect(shown).resolves.toEqual({ team: created });
    expect(root.querySelector('.card-backdrop')).toBeNull();
  });

  it('reloads with a line when the team filled up meanwhile, and gives up the card when already in a team', async () => {
    const api = fakeApi(ROWS, { status: 400, body: { error: 'full' } });
    const shown = open(api);
    await flush();
    root.querySelector('.picker__join').click();
    await flush();
    await flush();
    expect(api.teams).toHaveBeenCalledTimes(2);
    expect(root.querySelector('.picker__status').textContent).toBe(PICK_COPY.filled);
    api.join.mockResolvedValue({ status: 400, body: { error: 'in-team' } });
    root.querySelector('.picker__join').click();
    await expect(shown).resolves.toEqual({ team: null });
  });

  it('offers Try again when the list does not load, and closes on Back or Escape', async () => {
    const api = { teams: vi.fn(async () => ({ status: 0, body: null })), join: vi.fn() };
    const shown = open(api);
    await flush();
    expect(root.querySelector('.picker__status').textContent).toContain(PICK_COPY.offline);
    root.querySelector('[data-action="retry"]').click();
    expect(api.teams).toHaveBeenCalledTimes(2);
    document.dispatchEvent(new KeyboardEvent('keydown', { code: 'Escape' }));
    await expect(shown).resolves.toBeNull();
  });
});
