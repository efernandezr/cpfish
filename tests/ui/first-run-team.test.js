// @vitest-environment jsdom
import { describe, it, expect, vi, afterEach } from 'vitest';
import { config } from '../../shared/config.js';
import { createFirstRunShell } from '../../src/ui/first-run.js';
import { showTeamStep } from '../../src/ui/first-run-team.js';
import { FIRST_RUN_COPY, INVITE_COPY } from '../../src/ui/copy.js';
import { setLanguage, DICTIONARIES } from '../../src/ui/lang/index.js';

const flush = () => new Promise((resolve) => setTimeout(resolve, 0));
const team = (id, name, nickname, extra = {}) => ({ id, name, nickname, icon: 'compass', color: '#eb8200', members: 7, finishers: 2, full: false, ...extra });
const ROWS = [team('t1', 'Alpha', 'Reef Raiders', { members: 7 }), team('t2', 'Drupal', 'Full House', { members: 20, full: true }), team('t3', 'Basel', 'Basel Gang', { members: 16 })];

let root;
let shell;
afterEach(() => {
  shell?.close();
  root?.remove();
  setLanguage('en');
});

function open(options = {}, rows = ROWS) {
  root = document.createElement('div');
  document.body.append(root);
  shell = createFirstRunShell(root, { doc: document });
  const api = {
    teams: vi.fn(async () => ({ status: 200, body: { rows } })),
    join: vi.fn(async (id) => ({ status: 200, body: { team: rows.find((row) => row.id === id) } })),
    createTeam: vi.fn(async ({ name, icon, color }) => ({ status: 201, body: { team: team('new', name, null, { icon, color, members: 1 }) } })),
  };
  const pending = showTeamStep(shell, { api, teams: config.teams, maxMembers: 20, doc: document, ...options });
  return { api, pending };
}
const q = (selector) => root.querySelector(selector);

describe('showTeamStep', () => {
  it('shows 3 of 4, the title, the lede, the later line', async () => {
    open();
    await flush();
    expect(root.textContent).toContain('3 of 4');
    expect(q('.first-run__title').textContent).toBe(FIRST_RUN_COPY.team.title);
    expect(q('.first-run__lede').textContent).toBe(FIRST_RUN_COPY.team.lede);
    expect(root.textContent).toContain(FIRST_RUN_COPY.team.later);
    expect(root.textContent).toContain(FIRST_RUN_COPY.team.notHere);
    expect(q('[data-action="create"]').textContent).toBe(FIRST_RUN_COPY.team.create);
    expect(q('.picker__head')).not.toBeNull();
    expect(root.textContent).not.toContain('finished');
  });

  it('rows read "7 of 20 members" in room-first order', async () => {
    open();
    await flush();
    expect([...root.querySelectorAll('.picker__nickname')].map((n) => n.textContent)).toEqual(['Basel Gang', 'Reef Raiders', 'Full House']);
    const cells = [...root.querySelectorAll('.picker__num')].map((cell) => cell.textContent);
    expect(cells).toEqual(['16 of 20 members', '7 of 20 members', '20 of 20 members']);
    expect(cells[1]).toBe(INVITE_COPY.members(7, 20));
  });

  it('focuses the search box when shown, else the first Join', async () => {
    open();
    await flush();
    expect(q('.picker__search').hidden).toBe(true);
    expect(document.activeElement).toBe(q('.picker__join'));
    shell.close();
    root.remove();
    const many = Array.from({ length: 13 }, (_, i) => team(`m${i}`, `Team ${i}`, null));
    open({}, many);
    await flush();
    expect(q('.picker__search').hidden).toBe(false);
    expect(document.activeElement).toBe(q('.picker__search input'));
  });

  it('Join resolves the team', async () => {
    const { api, pending } = open();
    await flush();
    q('.picker__join').click();
    await expect(pending).resolves.toEqual({ team: ROWS[2] });
    expect(api.join).toHaveBeenCalledWith('t3');
  });

  it('Create a new team opens the create card and its team resolves the step', async () => {
    const { api, pending } = open();
    await flush();
    q('[data-action="create"]').click();
    const card = root.querySelector('.card-backdrop .team-create');
    expect(card).not.toBeNull();
    expect(root.querySelector(':scope > .card-backdrop')).not.toBeNull();
    card.querySelector('input[name="name"]').value = 'Kelp Crew';
    card.dispatchEvent(new Event('submit', { cancelable: true }));
    const result = await pending;
    expect(api.createTeam).toHaveBeenCalled();
    expect(result.team.name).toBe('Kelp Crew');
  });

  it("the create card's Back returns to the list", async () => {
    const { pending } = open();
    await flush();
    q('[data-action="create"]').click();
    const settled = vi.fn();
    pending.then(settled);
    root.querySelector('.team-create [data-action="back"]').click();
    await flush();
    expect(root.querySelector('.team-create')).toBeNull();
    expect(settled).not.toHaveBeenCalled();
    expect(document.activeElement).toBe(q('[data-action="create"]'));
    expect(q('.picker__list')).not.toBeNull();
  });

  it('a full or unknown invite shows its line', async () => {
    open({ note: 'full' });
    await flush();
    expect(q('.first-run__note').textContent).toBe(INVITE_COPY.full);
    shell.close();
    root.remove();
    open({ note: 'unknown' });
    await flush();
    expect(q('.first-run__note').textContent).toBe(INVITE_COPY.unknown);
    shell.close();
    root.remove();
    open();
    await flush();
    expect(q('.first-run__note')).toBeNull();
  });

  it('Back and Escape resolve back', async () => {
    const first = open();
    await flush();
    q('[data-action="back"]').click();
    await expect(first.pending).resolves.toEqual({ back: true });
    shell.close();
    root.remove();
    const second = open();
    await flush();
    document.dispatchEvent(new KeyboardEvent('keydown', { code: 'Escape', key: 'Escape' }));
    await expect(second.pending).resolves.toEqual({ back: true });
  });
});

describe('showTeamStep, a language change', () => {
  it('redraws the words and the rows in place, keeps the search and asks the server nothing new', async () => {
    const many = Array.from({ length: config.teams.listSearchFrom + 2 }, (_, n) => team(`t${n}`, `Team ${n}`, n === 3 ? 'Basel Gang' : null, { members: n % 5 }));
    const { api } = open({ note: 'full' }, many);
    await flush();
    const search = q('.picker__search input');
    search.value = 'basel';
    search.dispatchEvent(new Event('input'));
    expect(root.querySelectorAll('.picker__row')).toHaveLength(1);
    setLanguage('es');
    const es = DICTIONARIES.es;
    expect(q('.first-run__title').textContent).toBe(es['firstRun.team.title']);
    expect(q('.first-run__lede').textContent).toBe(es['firstRun.team.lede']);
    expect(q('.first-run__note').textContent).toBe(es['invite.full']);
    expect(q('[data-action="create"]').textContent).toBe(es['firstRun.team.create']);
    expect(q('.picker__prompt').textContent).toBe(es['firstRun.team.notHere']);
    expect(search.placeholder).toBe(es['firstRun.team.search']);
    expect(q('.first-run__back').textContent).toBe(es['firstRun.team.back']);
    expect(search.value).toBe('basel');
    expect(root.querySelectorAll('.picker__row')).toHaveLength(1);
    expect(q('.picker__join').textContent).toBe(es['pick.join']);
    expect(q('.picker__num').textContent).toBe(INVITE_COPY.members(3, 20));
    expect(api.teams).toHaveBeenCalledTimes(1);
  });
});
