// @vitest-environment jsdom
import { describe, it, expect, beforeEach, afterEach, vi } from 'vitest';
import { readFileSync } from 'node:fs';
import { config } from '../../shared/config.js';
import { mountTeamPage } from '../../src/pages/team-page.js';
import { fakeStorage } from '../net/fake-storage.js';
import { TEAM_PAGE_COPY, ACCOUNT_COPY, TITLE_COPY, SHARE_COPY, nicknameHint } from '../../src/ui/copy.js';
import { setLanguage, DICTIONARIES } from '../../src/ui/lang/index.js';

const flush = () => new Promise((resolve) => setTimeout(resolve, 0));
const TEAM = { inviteCode: 'K7QM2P', id: 't1', name: 'DM Argentina', nickname: 'Los Gauchos', icon: 'compass', color: '#eb8200', captainId: 'lucia' };
const ME = (id) => ({
  player: { id, name: id === 'ana' ? 'Ana Silva' : 'Lucia Romero', email: 'x', role: 'player', hidden: false },
  team: { ...TEAM, members: 2, finishers: 2, total: 25600, rank: 4, behind: { team: { id: 'd', name: 'Drupal', nickname: null, icon: 'wave', color: '#ffaa00' }, points: 180 } },
  settings: { opensAt: null, closesAt: null, maxTeamMembers: 20 },
});
const MEMBERS = {
  team: TEAM,
  rank: 4,
  total: 25600,
  members: [
    { id: 'lucia', name: 'Lucia Romero', finished: true, bestScore: 7300, lastDiveAt: '2026-12-03T14:20:00.000Z' },
    { id: 'ana', name: 'Ana Silva', finished: true, bestScore: 6450, lastDiveAt: '2026-12-04T09:40:00.000Z' },
    { id: 'mateo', name: 'Mateo Lopez', finished: false, bestScore: null, lastDiveAt: null },
  ],
};

function fakeApi(who = 'ana', overrides = {}) {
  return {
    me: vi.fn(async () => ({ status: 200, body: ME(who) })),
    teamMembers: vi.fn(async () => ({ status: 200, body: MEMBERS })),
    removeMember: vi.fn(async () => ({ status: 204, body: null })),
    makeCaptain: vi.fn(async () => ({ status: 204, body: null })),
    setNickname: vi.fn(async () => ({ status: 200, body: { team: TEAM } })),
    logout: vi.fn(async () => ({ status: 204, body: null })),
    login: vi.fn(),
    register: vi.fn(),
    ...overrides,
  };
}

let root;
beforeEach(() => {
  root = document.createElement('div');
  document.body.append(root);
});
afterEach(() => {
  root.remove();
  document.body.replaceChildren();
  setLanguage('en');
});
const rows = () => [...root.querySelectorAll('.page-table tbody tr')].map((row) => [...row.cells].slice(0, 4).map((cell) => cell.textContent));

describe('team.html', () => {
  it('keeps the page title in step with copy.js and loads its script', () => {
    const html = readFileSync('team.html', 'utf8');
    expect(html).toContain(`<title>${TEAM_PAGE_COPY.pageTitle}</title>`);
    expect(html).toContain('<meta name="robots" content="noindex, nofollow" />');
    expect(html).toContain('src="/src/pages/team.js"');
  });
});

describe('mountTeamPage', () => {
  it('the header holds the language pill', async () => {
    const onPickLanguage = vi.fn();
    await mountTeamPage(root, { api: fakeApi('ana'), config, language: 'es', onPickLanguage });
    const pill = root.querySelector('.page-header .language');
    expect(pill.querySelector('.language__button').textContent).toBe('Español');
    pill.querySelector('.language__button').click();
    pill.querySelector('[data-code="en"]').click();
    expect(onPickLanguage).toHaveBeenCalledWith('en');
  });

  it('shows a member the roster with the Captain and You tags, and the team side without captain tools', async () => {
    await mountTeamPage(root, { api: fakeApi('ana'), config });
    expect(rows()).toEqual([
      ['Lucia Romero Captain', 'Yes', '7,300', expect.stringMatching(/^3 Dec \d\d:\d\d$/)],
      ['Ana Silva You', 'Yes', '6,450', expect.stringMatching(/^4 Dec/)],
      ['Mateo Lopez', 'No', '', TEAM_PAGE_COPY.notYet],
    ]);
    expect(root.querySelector('tr.is-you').cells[0].textContent).toContain('Ana Silva');
    expect(root.querySelector('.page-team .team-tile').style.width).toBe('72px');
    expect(root.querySelector('.page-team__nickname').textContent).toBe('Los Gauchos');
    expect(root.querySelector('.page-team__name').textContent).toBe('DM Argentina');
    expect([...root.querySelectorAll('.page-stat')].map((tile) => tile.textContent)).toEqual(['Rank4', 'Total25,600', 'Members3 of 20']);
    expect(root.querySelector('.page-behind').textContent).toBe('180 behind Drupal.');
    expect(root.querySelector('.page-form')).toBeNull();
    expect(root.querySelector('.page-table .page-action')).toBeNull();
  });

  it('gives the captain Make captain and Remove on the other rows, each asking a second click', async () => {
    const api = fakeApi('lucia');
    await mountTeamPage(root, { api, config });
    const [captainRow, anaRow] = root.querySelectorAll('.page-table tbody tr');
    expect(captainRow.querySelector('.page-action')).toBeNull();
    const remove = anaRow.querySelector('.page-action--remove');
    remove.click();
    expect(api.removeMember).not.toHaveBeenCalled();
    expect(remove.textContent).toBe(`${TEAM_PAGE_COPY.remove}: ${TEAM_PAGE_COPY.confirm}`);
    remove.click();
    await flush();
    expect(api.removeMember).toHaveBeenCalledWith('ana');
    const handOver = root.querySelectorAll('.page-table tbody tr')[1].querySelector('.page-action--captain');
    handOver.click();
    handOver.click();
    await flush();
    expect(api.makeCaptain).toHaveBeenCalledWith('ana');
  });

  it('says so when a Remove or Make captain fails, and keeps the roster (Plan 4b)', async () => {
    const api = fakeApi('lucia', {
      removeMember: vi.fn(async () => ({ status: 400, body: { error: 'not-member' } })),
      makeCaptain: vi.fn(async () => ({ status: 0, body: null })),
    });
    await mountTeamPage(root, { api, config });
    expect(api.teamMembers).toHaveBeenCalledTimes(1);
    const remove = root.querySelectorAll('.page-table tbody tr')[1].querySelector('.page-action--remove');
    remove.click();
    remove.click();
    await flush();
    expect(root.querySelector('.page-panel--list .account__error').textContent).toBe(TEAM_PAGE_COPY.failed);
    expect(api.teamMembers).toHaveBeenCalledTimes(1);
    expect(rows()).toHaveLength(3);
    const handOver = root.querySelectorAll('.page-table tbody tr')[2].querySelector('.page-action--captain');
    handOver.click();
    handOver.click();
    await flush();
    expect(api.makeCaptain).toHaveBeenCalledWith('mateo');
    expect(root.querySelector('.page-panel--list .account__error').textContent).toBe(TEAM_PAGE_COPY.failed);
    expect(root.querySelector('.page-header__logo').getAttribute('alt')).toBe(TITLE_COPY.name);
  });

  it('lets the captain set the nickname, and says when it is taken', async () => {
    const api = fakeApi('lucia');
    await mountTeamPage(root, { api, config });
    const form = root.querySelector('.page-form');
    expect(form.querySelector('.account__hint').textContent).toBe(nicknameHint(2, 24, 'DM Argentina'));
    form.elements.nickname.value = '  Los   Pumas ';
    form.dispatchEvent(new Event('submit', { cancelable: true }));
    await flush();
    expect(api.setNickname).toHaveBeenCalledWith('Los Pumas');
    api.setNickname.mockResolvedValue({ status: 409, body: { error: 'nickname-taken' } });
    const again = root.querySelector('.page-form');
    again.elements.nickname.value = 'La Ola';
    again.dispatchEvent(new Event('submit', { cancelable: true }));
    await flush();
    expect(root.querySelector('.page-form .account__error').textContent).toBe(TEAM_PAGE_COPY.nicknameTaken);
    again.elements.nickname.value = 'L';
    again.dispatchEvent(new Event('submit', { cancelable: true }));
    expect(root.querySelector('.page-form .account__error').textContent).toMatch(/2 to 24/);
  });

  it('lets every member copy the invite link', async () => {
    const copy = vi.fn(async () => true);
    await mountTeamPage(root, { api: fakeApi('ana'), config, copy, origin: 'https://test.example' });
    const text = 'Join Los Gauchos (DM Argentina) in Deep Harvest: https://test.example/?join=K7QM2P';
    expect(root.querySelector('.page-share__button').textContent).toBe(TEAM_PAGE_COPY.invite);
    expect(root.querySelector('.page-share__text').textContent).toBe(`Copies: ${text}`);
    root.querySelector('.page-share__button').click();
    await flush();
    expect(copy).toHaveBeenCalledWith(text, expect.anything());
    expect(root.querySelector('.page-share__button .copied-flash').textContent).toBe(SHARE_COPY.linkCopied);
    expect(root.querySelector('.page-share__button .copied-flash__detail')).toBeNull();
  });

  it('leaves the team on a second click and goes to the game', async () => {
    const api = fakeApi('ana', { leaveTeam: vi.fn(async () => ({ status: 204, body: null })) });
    const navigate = vi.fn();
    const tabStorage = fakeStorage();
    await mountTeamPage(root, { api, config, navigate, tabStorage });
    const leave = root.querySelector('.page-leave');
    expect(leave.textContent).toBe(TEAM_PAGE_COPY.leave);
    leave.click();
    expect(leave.textContent).toBe(TEAM_PAGE_COPY.leaveConfirm);
    expect(api.leaveTeam).not.toHaveBeenCalled();
    leave.click();
    await flush();
    expect(api.leaveTeam).toHaveBeenCalledTimes(1);
    expect(navigate).toHaveBeenCalledWith('/');
    expect(tabStorage.data.get(config.net.storageKeys.quickReturn)).toBe('1');
  });

  it('marks the quick return when Back to the game is clicked', async () => {
    const tabStorage = fakeStorage();
    await mountTeamPage(root, { api: fakeApi('ana'), config, tabStorage });
    const back = root.querySelector('.page-header__link');
    expect(back.getAttribute('href')).toBe('/');
    expect(tabStorage.data.has(config.net.storageKeys.quickReturn)).toBe(false);
    back.addEventListener('click', (event) => event.preventDefault());
    back.click();
    expect(tabStorage.data.get(config.net.storageKeys.quickReturn)).toBe('1');
  });

  it("clears the game's kept me after a leave, and keeps it when the leave fails", async () => {
    const key = config.net.storageKeys.me;
    const kept = JSON.stringify({ player: { id: 'ana' }, team: { id: 4 } });
    for (const [status, cleared] of [[204, true], [500, false]]) {
      const storage = new Map([[key, kept]]);
      const fakeStorage = { getItem: (k) => storage.get(k) ?? null, setItem: (k, v) => storage.set(k, String(v)), removeItem: (k) => storage.delete(k) };
      const api = fakeApi('ana', { leaveTeam: vi.fn(async () => ({ status, body: null })) });
      const navigate = vi.fn();
      root.replaceChildren();
      await mountTeamPage(root, { api, config, navigate, storage: fakeStorage });
      root.querySelector('.page-leave').click();
      root.querySelector('.page-leave').click();
      await flush();
      expect({ status, has: storage.has(key) }).toEqual({ status, has: !cleared });
    }
  });

  it('stays and says so when leaving fails', async () => {
    const api = fakeApi('ana', { leaveTeam: vi.fn(async () => ({ status: 500, body: null })) });
    const navigate = vi.fn();
    await mountTeamPage(root, { api, config, navigate });
    root.querySelector('.page-leave').click();
    root.querySelector('.page-leave').click();
    await flush();
    expect(navigate).not.toHaveBeenCalled();
    expect(root.querySelector('.page-panel--side .account__error').textContent).toBe(TEAM_PAGE_COPY.failed);
  });

  it('opens the Account card without a session, and points a player without a team back to the game', async () => {
    const api = fakeApi('ana', { me: vi.fn(async () => ({ status: 401, body: { error: 'auth' } })) });
    mountTeamPage(root, { api, config });
    await flush();
    expect(document.querySelector('.card.account .card__title').textContent).toBe(ACCOUNT_COPY.title);
    root.replaceChildren();
    const loner = fakeApi('ana', { me: vi.fn(async () => ({ status: 200, body: { ...ME('ana'), team: null } })) });
    await mountTeamPage(root, { api: loner, config });
    expect(root.querySelector('.page-note').textContent).toBe(TEAM_PAGE_COPY.noTeam);
    expect(loner.teamMembers).not.toHaveBeenCalled();
  });

  it('logs out from the header', async () => {
    const api = fakeApi('ana');
    await mountTeamPage(root, { api, config });
    api.me.mockResolvedValue({ status: 401, body: { error: 'auth' } });
    root.querySelector('.page-header__out').click();
    await flush();
    expect(api.logout).toHaveBeenCalled();
  });
});

describe('mountTeamPage, a language change', () => {
  it('redraws the page in place from the answers it has, keeps the typed nickname and the focus on the pill', async () => {
    const api = fakeApi('lucia');
    await mountTeamPage(root, { api, config, language: 'en', onPickLanguage: (code) => setLanguage(code) });
    root.querySelector('#team-nickname').value = 'Pampas';
    root.querySelector('.page-header .language__button').click();
    root.querySelector('.page-header [data-code="es"]').click();
    const es = DICTIONARIES.es;
    expect(document.title).toBe(es['teamPage.pageTitle']);
    expect(root.querySelector('.page-panel__head h2').textContent).toBe(es['teamPage.members']);
    expect(root.querySelector('.page-header__link').textContent).toBe(es['teamPage.back']);
    expect(root.querySelector('.page-header .language__button').textContent).toBe('Español');
    expect(document.activeElement).toBe(root.querySelector('.page-header .language__button'));
    expect(root.querySelector('#team-nickname').value).toBe('Pampas');
    expect(rows()[0][2]).toBe('7.300');
    expect(api.me).toHaveBeenCalledTimes(1);
    expect(api.teamMembers).toHaveBeenCalledTimes(1);
  });
});
