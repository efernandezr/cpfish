// @vitest-environment jsdom
import { describe, it, expect, vi, afterEach } from 'vitest';
import { config } from '../../shared/config.js';
import { createTeamList } from '../../src/ui/team-list.js';
import { PICK_COPY } from '../../src/ui/copy.js';

const flush = () => new Promise((resolve) => setTimeout(resolve, 0));
const team = (id, name, nickname, extra = {}) => ({ id, name, nickname, icon: 'compass', color: '#eb8200', members: 12, finishers: 7, full: false, ...extra });
const ROWS = [
  team('t1', 'Alpha', 'Alpha Crew', { members: 3 }),
  team('t2', 'Drupal', null, { members: 20, full: true }),
  team('t3', 'Basel', 'Basel Gang', { members: 16 }),
];

let host;
afterEach(() => host?.remove());

function make(options = {}, answers = {}) {
  const api = {
    teams: vi.fn(async () => ({ status: 200, body: { rows: ROWS } })),
    join: vi.fn(async () => ({ status: 200, body: { team: ROWS[0] } })),
    ...answers,
  };
  const onJoined = vi.fn();
  const onCreate = vi.fn();
  const list = createTeamList({ api, teams: config.teams, maxMembers: 20, onJoined, onCreate, ...options });
  host = document.createElement('div');
  document.body.append(host);
  host.append(list.element);
  return { api, list, onJoined, onCreate };
}
const nicknames = () => [...host.querySelectorAll('.picker__nickname')].map((n) => n.textContent);

describe('createTeamList', () => {
  it('room-first order with no Finished column', async () => {
    const { list } = make({ finished: false, order: 'room-first', membersText: (n, max) => `${n} of ${max} members` });
    await list.load();
    expect(nicknames()).toEqual(['Basel Gang', 'Alpha Crew', 'Drupal']);
    const first = host.querySelector('.picker__row');
    expect([...first.querySelectorAll('.picker__num')].map((cell) => cell.textContent)).toEqual(['16 of 20 members']);
    expect(host.querySelectorAll('.picker__head span')).toHaveLength(4);
    expect(host.querySelector('.team-list--no-finished')).not.toBeNull();
  });

  it('the name order and the Finished column by default', async () => {
    const { list } = make();
    await list.load();
    expect(nicknames()).toEqual(['Alpha Crew', 'Drupal', 'Basel Gang']);
    const first = host.querySelector('.picker__row');
    expect([...first.querySelectorAll('.picker__num')].map((cell) => cell.textContent)).toEqual(['3 of 20', '7 finished']);
    expect(host.querySelectorAll('.picker__head span')).toHaveLength(5);
  });

  it('a full team reloads the list with the filled line', async () => {
    const { api, list } = make({}, { join: vi.fn(async () => ({ status: 409, body: { error: 'full' } })) });
    await list.load();
    host.querySelector('.picker__join').click();
    await flush();
    expect(api.teams).toHaveBeenCalledTimes(2);
    expect(host.querySelector('.picker__status').textContent).toBe(PICK_COPY.filled);
  });

  it('Join calls onJoined with the team', async () => {
    const { api, list, onJoined } = make();
    await list.load();
    host.querySelector('.picker__join').click();
    await flush();
    expect(api.join).toHaveBeenCalledWith('t1');
    expect(onJoined).toHaveBeenCalledWith({ team: ROWS[0] });
  });

  it('the Create button calls onCreate and a full team reads Full with a named button', async () => {
    const { list, onCreate } = make();
    await list.load();
    host.querySelector('[data-action="create"]').click();
    expect(onCreate).toHaveBeenCalledTimes(1);
    const full = host.querySelector('[data-team="t2"] .picker__join');
    expect(full.disabled).toBe(true);
    expect(full.getAttribute('aria-label')).toBe('Drupal: Full');
  });
});
