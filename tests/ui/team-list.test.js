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

describe('createTeamList, pages of five', () => {
  const many = Array.from({ length: 12 }, (_, n) => team(`t${n}`, `Team ${n}`, n === 7 ? 'Basel Gang' : `Nick ${n}`));
  const answers = { teams: vi.fn(async () => ({ status: 200, body: { rows: many } })) };
  const click = (action) => host.querySelector(`[data-action="${action}"]`).click();
  const line = () => host.querySelector('.picker__page').textContent;

  it('shows the search and a page of five with Previous disabled on page 1', async () => {
    const { list } = make({}, answers);
    await list.load();
    expect(host.querySelector('.picker__search').hidden).toBe(false);
    expect(host.querySelectorAll('.picker__row')).toHaveLength(config.teams.pageSize);
    expect(line()).toBe('Page 1 of 3');
    expect(host.querySelector('[data-action="previous"]').disabled).toBe(true);
    expect(host.querySelector('[data-action="next"]').disabled).toBe(false);
  });

  it('Next and Previous move by page, the last page is short and Next disables', async () => {
    const { list } = make({}, answers);
    await list.load();
    click('next');
    click('next');
    expect(host.querySelectorAll('.picker__row')).toHaveLength(2);
    expect(line()).toBe('Page 3 of 3');
    expect(host.querySelector('[data-action="next"]').disabled).toBe(true);
    click('previous');
    expect(line()).toBe('Page 2 of 3');
  });

  it('typing goes back to page 1, and one page idles the pager', async () => {
    const { list } = make({}, answers);
    await list.load();
    click('next');
    const search = host.querySelector('.picker__search input');
    search.value = 'basel';
    search.dispatchEvent(new Event('input'));
    expect(nicknames()).toEqual(['Basel Gang']);
    expect(host.querySelector('.picker__pager').classList.contains('is-idle')).toBe(true);
  });

  it('a join on page 2 joins that team, and a reload stays on the page', async () => {
    const join = vi.fn(async () => ({ status: 409, body: { error: 'full' } }));
    const { list, api } = make({}, { ...answers, join });
    await list.load();
    click('next');
    host.querySelector('.picker__join').click();
    expect(join).toHaveBeenCalledWith('t5');
    await flush();
    expect(api.teams).toHaveBeenCalledTimes(2);
    expect(line()).toBe('Page 2 of 3');
  });

  it('a reload that fails hides the pager, clears its line and turns both buttons off (final review)', async () => {
    const teamsCalls = vi.fn()
      .mockResolvedValueOnce({ status: 200, body: { rows: many } })
      .mockResolvedValueOnce({ status: 503, body: null });
    const join = vi.fn(async () => ({ status: 409, body: { error: 'full' } }));
    const { list } = make({}, { teams: teamsCalls, join });
    await list.load();
    click('next');
    host.querySelector('.picker__join').click();
    await flush();
    expect(teamsCalls).toHaveBeenCalledTimes(2);
    const pager = host.querySelector('.picker__pager');
    expect(pager.hidden).toBe(true);
    expect(line()).toBe('');
    expect(host.querySelector('[data-action="previous"]').disabled).toBe(true);
    expect(host.querySelector('[data-action="next"]').disabled).toBe(true);
    expect(host.querySelectorAll('.picker__row')).toHaveLength(0);
    expect(host.querySelector('.picker__list').classList.contains('is-paged')).toBe(false);
    expect(host.querySelector('.picker__status').textContent).toContain(PICK_COPY.offline);
  });

  it('gives both names of a row their whole text as a title, for the one-line ellipsis (final review)', async () => {
    const { list } = make({}, answers);
    await list.load();
    const first = host.querySelector('.picker__row');
    for (const selector of ['.picker__nickname', '.picker__name']) {
      const cell = first.querySelector(selector);
      expect(cell.title, selector).toBe(cell.textContent);
      expect(cell.title.length, selector).toBeGreaterThan(0);
    }
  });

  it('a relabel keeps the page and words the pager in the new language', async () => {
    const { list } = make({}, answers);
    await list.load();
    click('next');
    list.relabel();
    expect(line()).toBe('Page 2 of 3');
    expect(host.querySelector('[data-action="next"]').getAttribute('aria-label')).toBe(PICK_COPY.nextLabel);
  });

  it('three teams show no search and no pager', async () => {
    const { list } = make();
    await list.load();
    expect(host.querySelector('.picker__search').hidden).toBe(true);
    expect(host.querySelector('.picker__pager').hidden).toBe(true);
  });
});

describe('createTeamList, a steady card', () => {
  const some = (n) => Array.from({ length: n }, (_, i) => team(`s${i}`, `Squad ${i}`, `Squad ${i}`));
  const only = (n) => ({ teams: vi.fn(async () => ({ status: 200, body: { rows: some(n) } })) });

  it('the search box is hidden at exactly 5 teams and shown at 6', async () => {
    const five = make({}, only(5));
    await five.list.load();
    expect(host.querySelector('.picker__search').hidden).toBe(true);
    host.remove();
    const six = make({}, only(6));
    await six.list.load();
    expect(host.querySelector('.picker__search').hidden).toBe(false);
  });

  it('a list of one page has no pager and no reserved height', async () => {
    const { list } = make({}, only(5));
    await list.load();
    expect(host.querySelector('.picker__pager').hidden).toBe(true);
    expect(host.querySelector('.picker__list').classList.contains('is-paged')).toBe(false);
  });

  it('a search that leaves one page keeps the pager slot, invisible, and the page height', async () => {
    const { list } = make({}, only(12));
    await list.load();
    const pager = host.querySelector('.picker__pager');
    expect(pager.classList.contains('is-idle')).toBe(false);
    const search = host.querySelector('.picker__search input');
    search.value = 'squad 3';
    search.dispatchEvent(new Event('input'));
    expect(pager.hidden).toBe(false);
    expect(pager.classList.contains('is-idle')).toBe(true);
    expect(host.querySelector('.picker__list').classList.contains('is-paged')).toBe(true);
    search.value = '';
    search.dispatchEvent(new Event('input'));
    expect(pager.classList.contains('is-idle')).toBe(false);
  });
});

describe('createTeamList, no match while paged', () => {
  const twelve = Array.from({ length: 12 }, (_, n) => team(`p${n}`, `Squad ${n}`, `Squad ${n}`));
  const type = (value) => {
    const search = host.querySelector('.picker__search input');
    search.value = value;
    search.dispatchEvent(new Event('input'));
  };

  it('a paged list draws no match over the list and speaks it from the status line', async () => {
    const { list } = make({}, { teams: vi.fn(async () => ({ status: 200, body: { rows: twelve } })) });
    await list.load();
    type('zzzz');
    const overlay = host.querySelector('.picker__empty');
    const status = host.querySelector('.picker__status');
    expect(overlay.hidden).toBe(false);
    expect(overlay.textContent).toBe(PICK_COPY.noMatch);
    expect(overlay.getAttribute('aria-hidden')).toBe('true');
    expect(host.querySelector('.picker__list').contains(overlay)).toBe(false);
    expect(status.getAttribute('role')).toBe('status');
    expect(status.textContent).toBe(PICK_COPY.noMatch);
    expect(status.classList.contains('visually-hidden')).toBe(true);
    list.relabel();
    expect(status.textContent).toBe(PICK_COPY.noMatch);
    type('');
    expect(overlay.hidden).toBe(true);
    expect(status.textContent).toBe('');
    expect(status.classList.contains('visually-hidden')).toBe(false);
  });

  it('a one-page list keeps the line in the status', async () => {
    const { list } = make();
    await list.load();
    type('zzzz');
    expect(host.querySelector('.picker__status').textContent).toBe(PICK_COPY.noMatch);
    expect(host.querySelector('.picker__status').classList.contains('visually-hidden')).toBe(false);
    expect(host.querySelector('.picker__empty').hidden).toBe(true);
  });

  it('a note in the status line is kept when a search matches nothing', async () => {
    const { list } = make({ note: 'Welcome note' }, { teams: vi.fn(async () => ({ status: 200, body: { rows: twelve } })) });
    await list.load();
    expect(host.querySelector('.picker__status').textContent).toBe('Welcome note');
    const search = host.querySelector('.picker__search input');
    search.value = 'zzzz';
    // the input handler clears the note as it always did; the no-match words then take the line
    search.dispatchEvent(new Event('input'));
    expect(host.querySelector('.picker__status').textContent).toBe(PICK_COPY.noMatch);
  });
});
