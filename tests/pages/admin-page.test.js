// @vitest-environment jsdom
import { describe, it, expect, beforeEach, afterEach, vi } from 'vitest';
import { readFileSync, existsSync } from 'node:fs';
import { config } from '../../shared/config.js';
import { mountAdminPage } from '../../src/pages/admin-page.js';
import { ADMIN_COPY, ACCOUNT_COPY, TITLE_COPY } from '../../src/ui/copy.js';

const flush = async () => {
  for (let i = 0; i < 4; i += 1) await new Promise((resolve) => setTimeout(resolve, 0));
};
const domain = config.accounts.allowedDomains[0];
const ADMIN = { player: { id: 'boss', name: 'Org Admin', email: `org.admin@${domain}`, role: 'admin', hidden: false }, team: null, settings: {} };
const GAUCHOS = { id: 't1', name: 'DM Argentina', nickname: 'Los Gauchos', icon: 'compass', color: '#eb8200', captain: { id: 'lucia', name: 'Lucia Romero' }, inviteCode: 'K7QM2P', madeByPlayer: true, members: 2, finishers: 1, total: 5120 };
const EMPTY = { id: 't2', name: 'Drupal', nickname: null, icon: 'wave', color: '#ffaa00', captain: null, inviteCode: 'ZZ2222', madeByPlayer: false, members: 0, finishers: 0, total: 0 };
const ANA = { id: 'ana', name: 'Ana Silva', email: `ana.silva@${domain}`, team: { id: 't1', name: 'DM Argentina', nickname: 'Los Gauchos', icon: 'compass', color: '#eb8200' }, role: 'player', hidden: false, runs: 4, bestScore: 6450, lastDiveAt: '2026-12-04T09:40:00.000Z' };
const LUCIA = { ...ANA, id: 'lucia', name: 'Lucia Romero', email: `lucia.romero@${domain}` };

function fakeApi(overrides = {}) {
  const lists = {
    teams: { rows: [GAUCHOS, EMPTY] },
    players: { rows: [ANA, LUCIA] },
    questions: {
      rows: [
        { id: 11, balloon: 1, body: 'In which year was Syngenta formed?', options: ['1996', '2000', '2004', '2010'], correct: 1, published: true, position: 1, createdAt: '2026-12-01T10:00:00.000Z' },
        { id: 12, balloon: 1, body: "Where is Syngenta's head office?", options: ['Zurich', 'Basel', 'Geneva', 'Bern'], correct: 1, published: false, position: 2, createdAt: '2026-12-01T10:00:00.000Z' },
        { id: 21, balloon: 2, body: 'Callisto is a herbicide for which crop above all?', options: ['Rice', 'Maize', 'Cotton', 'Potatoes'], correct: 1, published: true, position: 1, createdAt: '2026-12-01T10:00:00.000Z' },
        { id: 22, balloon: 2, body: 'Which of these is a Syngenta seeds brand?', options: ['Pioneer', 'NK', 'DEKALB', 'Asgrow'], correct: 1, published: true, position: 5, createdAt: '2026-12-01T10:00:00.000Z' },
      ],
    },
    thanks: {
      rows: [
        { id: 2, body: '<b>hi</b> and thanks', createdAt: '2026-12-10T10:00:00.000Z', removedAt: null, author: { name: 'Lucia Romero', team: 'DM Argentina' }, removedBy: null },
        { id: 1, body: 'Old note', createdAt: '2026-12-09T10:00:00.000Z', removedAt: '2026-12-10T11:00:00.000Z', author: { name: 'Ana Silva', team: null }, removedBy: 'Ana Silva' },
      ],
    },
    settings: { settings: { opensAt: '2026-11-24T09:00:00.000Z', closesAt: '2026-12-07T18:00:00.000Z', maxTeamMembers: 20 } },
  };
  return {
    me: vi.fn(async () => ({ status: 200, body: ADMIN })),
    logout: vi.fn(async () => ({ status: 204, body: null })),
    login: vi.fn(),
    adminList: vi.fn(async (resource) => ({ status: 200, body: lists[resource] })),
    adminCreate: vi.fn(async () => ({ status: 201, body: {} })),
    adminUpdate: vi.fn(async (resource, body) => ({ status: 200, body: resource === 'players' ? { player: { ...ANA, ...body } } : resource === 'settings' ? { settings: { ...lists.settings.settings, ...body } } : resource === 'thanks' ? { row: { ...lists.thanks.rows.find((row) => row.id === body.id), removedAt: body.removed ? '2026-12-11T09:00:00.000Z' : null, removedBy: body.removed ? 'Org Admin' : null } } : {} })),
    adminDelete: vi.fn(async () => ({ status: 204, body: null })),
    ...overrides,
  };
}

let root;
beforeEach(() => {
  root = document.createElement('div');
  document.body.append(root);
});
afterEach(() => {
  document.body.replaceChildren();
});
const open = async (api = fakeApi(), options = {}) => {
  await mountAdminPage(root, { api, config, now: () => new Date('2026-12-01T12:00:00Z'), ...options });
  return api;
};
const goTo = async (tab) => {
  root.querySelector(`[data-tab="${tab}"]`).click();
  await flush();
};

describe('admin.html', () => {
  it('is a Vite page now, the Plan 3 public page is gone, and its title matches copy.js', () => {
    expect(existsSync('public/admin.html')).toBe(false);
    const html = readFileSync('admin.html', 'utf8');
    expect(html).toContain(`<title>${ADMIN_COPY.pageTitle}</title>`);
    expect(html).toContain('<meta name="robots" content="noindex, nofollow" />');
    expect(html).toContain('src="/src/pages/admin.js"');
    expect(readFileSync('vite.config.js', 'utf8')).toMatch(/rolldownOptions[\s\S]*admin\.html/);
  });
});

describe('mountAdminPage: who gets in', () => {
  it('opens the Log in card without a session, Log in only', async () => {
    mountAdminPage(root, { api: fakeApi({ me: vi.fn(async () => ({ status: 401, body: { error: 'auth' } })) }), config });
    await flush();
    expect(document.querySelector('.card.account .card__title').textContent).toBe(ACCOUNT_COPY.title);
    expect(document.querySelector('[role="tab"][data-view="register"]')).toBeNull();
  });

  it('keeps a player who is not an admin out', async () => {
    await open(fakeApi({ me: vi.fn(async () => ({ status: 200, body: { ...ADMIN, player: { ...ADMIN.player, role: 'player' } } })) }));
    expect(root.querySelector('.page-note').textContent).toBe(ADMIN_COPY.notAdmin);
    expect(root.querySelector('.page-nav')).toBeNull();
  });

  it('shows the six pill tabs and the admin line for an admin', async () => {
    await open();
    expect([...root.querySelectorAll('.page-nav .board__tab')].map((pill) => pill.textContent)).toEqual(['Teams', 'Players', 'Questions', 'Notes', 'Settings', 'Report']);
    expect(root.querySelector('.page-header__who').textContent).toContain('Org Admin · admin');
  });
});

describe('mountAdminPage: Teams', () => {
  it('lists teams with both names, captain, members, finished and total; Delete only for an empty team', async () => {
    await open();
    const rows = [...root.querySelectorAll('.admin-table tbody tr')];
    expect([...rows[0].cells].slice(1, 7).map((cell) => cell.textContent)).toEqual(['Los Gauchos', 'DM Argentina', 'Lucia Romero', '2', '1', '5,120']);
    expect([...rows[1].cells].slice(1, 4).map((cell) => cell.textContent)).toEqual([ADMIN_COPY.noNickname, 'Drupal', ADMIN_COPY.noCaptain]);
    expect(rows[0].querySelector('.page-action--off').title).toBe(ADMIN_COPY.onlyEmpty);
    expect(rows[1].querySelector('.page-action--remove')).not.toBeNull();
  });

  it('shows each teams invite link from the pages origin and marks player-made teams', async () => {
    await open(fakeApi(), { origin: 'https://test.example' });
    const rows = [...root.querySelectorAll('.admin-table tbody tr')];
    expect(rows[0].cells[7].textContent).toBe(`https://test.example/?join=K7QM2P ${ADMIN_COPY.playerMade}`);
    expect(rows[1].cells[7].textContent).toBe('https://test.example/?join=ZZ2222');
    expect(rows[0].textContent).toContain(ADMIN_COPY.playerMade);
    expect(rows[1].textContent).not.toContain(ADMIN_COPY.playerMade);
  });

  it('creates a team with icon, color and a captain email', async () => {
    const api = await open();
    const form = root.querySelector('.admin-form');
    form.querySelector('#admin-team-name').value = 'Data and Analytics';
    form.querySelector('#admin-team-nickname').value = 'Sonar Squad';
    form.querySelector('[data-icon="compass"]').click();
    form.querySelector('[data-color="#ab2e78"]').click();
    expect(form.querySelector('[data-icon="compass"]').getAttribute('aria-pressed')).toBe('true');
    const captain = form.querySelector('#admin-team-captain');
    captain.value = 'priya.shah@elsewhere.invalid';
    captain.dispatchEvent(new Event('input'));
    form.querySelector('.card__button').click();
    await flush();
    expect(api.adminCreate).toHaveBeenCalledWith('teams', { name: 'Data and Analytics', nickname: 'Sonar Squad', icon: 'compass', color: '#ab2e78', captainEmail: `priya.shah@${domain}` });
  });

  it('asks for an icon and a color, and says when a name is taken', async () => {
    const api = await open(fakeApi({ adminCreate: vi.fn(async () => ({ status: 409, body: { error: 'name-taken' } })) }));
    const form = root.querySelector('.admin-form');
    form.querySelector('.card__button').click();
    expect(form.querySelector('.account__error').textContent).toBe(ADMIN_COPY.pickIcon);
    form.querySelector('[data-icon="kelp"]').click();
    form.querySelector('.card__button').click();
    expect(form.querySelector('.account__error').textContent).toBe(ADMIN_COPY.pickColor);
    form.querySelector('[data-color="#00a0be"]').click();
    form.querySelector('.card__button').click();
    await flush();
    expect(api.adminCreate).toHaveBeenCalledTimes(1);
    expect(root.querySelector('.admin-form .account__error').textContent).toBe(ADMIN_COPY.nameTaken);
  });

  it('edits a team, sets its captain from its members, and deletes an empty one on a second click', async () => {
    const api = await open();
    const [gauchos, drupal] = root.querySelectorAll('.admin-table tbody tr');
    gauchos.querySelector('.page-action').click();
    const form = root.querySelector('.admin-form');
    expect(form.querySelector('h2').textContent).toBe(ADMIN_COPY.editTeam);
    expect(form.querySelector('#admin-team-captain')).toBeNull();
    form.querySelector('#admin-team-nickname').value = 'Los Pumas';
    form.querySelector('.card__button').click();
    await flush();
    expect(api.adminUpdate).toHaveBeenCalledWith('teams', { id: 't1', name: 'DM Argentina', nickname: 'Los Pumas', icon: 'compass', color: '#eb8200' });
    root.querySelectorAll('.admin-table tbody tr')[0].querySelectorAll('.page-action')[1].click();
    const select = root.querySelector('#admin-captain');
    expect([...select.options].map((option) => option.textContent)).toEqual([ADMIN_COPY.captainNone, 'Ana Silva', 'Lucia Romero']);
    select.value = 'ana';
    root.querySelector('.admin-form .card__button').click();
    await flush();
    expect(api.adminUpdate).toHaveBeenLastCalledWith('teams', { id: 't1', captainId: 'ana' });
    const remove = root.querySelectorAll('.admin-table tbody tr')[1].querySelector('.page-action--remove');
    remove.click();
    expect(api.adminDelete).not.toHaveBeenCalled();
    remove.click();
    await flush();
    expect(api.adminDelete).toHaveBeenCalledWith('teams', { id: 't2' });
    expect(drupal).toBeDefined();
  });
});

describe('mountAdminPage: Players, Settings, Report', () => {
  it('searches players and edits one, a new password included', async () => {
    const api = await open();
    await goTo('players');
    expect(root.querySelector('.page-panel__head .page-muted').textContent).toBe('2 players');
    const search = root.querySelector('#admin-player-search');
    search.value = 'silva';
    search.dispatchEvent(new Event('input'));
    await flush();
    expect(api.adminList).toHaveBeenLastCalledWith('players', 'silva');
    root.querySelector('tr[data-player="ana"]').click();
    const form = root.querySelector('.admin-form');
    expect(form.querySelector('#admin-player-email').value).toBe('ana.silva');
    form.querySelector('[data-role="admin"]').click();
    form.querySelector('#admin-player-hidden').checked = true;
    form.querySelector('#admin-player-team').value = '';
    form.querySelector('#admin-player-password').value = 'brand-new-password';
    form.querySelector('.card__button').click();
    await flush();
    expect(api.adminUpdate).toHaveBeenCalledWith('players', { id: 'ana', name: 'Ana Silva', email: `ana.silva@${domain}`, teamId: null, role: 'admin', hidden: true, password: 'brand-new-password' });
  });

  it('lists the questions by balloon with their corners, order, state and right answer; Up, Publish and Delete call the resource (Plan 4d)', async () => {
    const api = await open();
    await goTo('questions');
    const sections = [...root.querySelectorAll('.admin-balloon')];
    expect(sections.map((section) => section.dataset.balloon)).toEqual(['1', '2', '3', '4']);
    expect(sections[0].querySelector('h2').textContent).toBe('Challenge 1 · back left, by the jellyfish · 2 of 10');
    expect(sections[2].querySelector('.admin-balloon__empty').textContent).toBe(ADMIN_COPY.noQuestions);
    const [year, basel] = sections[0].querySelectorAll('.admin-question');
    expect(year.querySelector('.page-muted').textContent).toBe('1 · Published · answer 2');
    expect(basel.querySelector('.page-muted').textContent).toBe('2 · Draft · answer 2');
    expect(basel.querySelector('p').textContent).toBe("Where is Syngenta's head office?");
    const buttons = (row) => [...row.querySelectorAll('button')].map((button) => [button.textContent, button.disabled]);
    expect(buttons(year)).toEqual([['Edit', false], ['Up', true], ['Down', false], ['Unpublish', false], ['Delete', false]]);
    expect(buttons(basel)).toEqual([['Edit', false], ['Up', false], ['Down', true], ['Publish', false], ['Delete', false]]);
    basel.querySelectorAll('button')[1].click();
    await flush();
    expect(api.adminUpdate).toHaveBeenCalledWith('questions', { id: 12, position: 1 });
    expect(api.adminUpdate).toHaveBeenCalledWith('questions', { id: 11, position: 2 });
    // Balloon 2's second question sits at a stale position (5, from an earlier delete); Up still
    // renumbers both by their shown order, and nothing else in the balloon is touched.
    api.adminUpdate.mockClear();
    root.querySelectorAll('.admin-balloon')[1].querySelectorAll('.admin-question')[1].querySelectorAll('button')[1].click();
    await flush();
    expect(api.adminUpdate).toHaveBeenCalledTimes(2);
    expect(api.adminUpdate).toHaveBeenCalledWith('questions', { id: 22, position: 1 });
    expect(api.adminUpdate).toHaveBeenCalledWith('questions', { id: 21, position: 2 });
    root.querySelectorAll('.admin-balloon')[0].querySelectorAll('.admin-question')[1].querySelectorAll('button')[3].click();
    await flush();
    expect(api.adminUpdate).toHaveBeenCalledWith('questions', { id: 12, published: true });
    const remove = root.querySelectorAll('.admin-balloon')[1].querySelector('.page-action--remove');
    remove.click();
    expect(remove.textContent).toBe(`${ADMIN_COPY.delete}: ${ADMIN_COPY.confirm}`);
    remove.click();
    await flush();
    expect(api.adminDelete).toHaveBeenCalledWith('questions', { id: 21 });
  });

  it('adds a question from the form, edits one in place, and refuses a full balloon before asking the server (Plan 4d)', async () => {
    const full = Array.from({ length: config.quiz.maxPerBalloon }, (_, i) => ({ id: 400 + i, balloon: 4, body: `Q${i}`, options: ['a', 'b', 'c', 'd'], correct: 0, published: true, position: i + 1, createdAt: '2026-12-01T10:00:00.000Z' }));
    const api = fakeApi();
    const plain = api.adminList;
    api.adminList = vi.fn(async (resource, q) => {
      const reply = await plain(resource, q);
      return resource === 'questions' ? { status: 200, body: { rows: [...reply.body.rows, ...full] } } : reply;
    });
    await open(api);
    await goTo('questions');
    const form = root.querySelector('.admin-form');
    expect(form.querySelector('h2').textContent).toBe(ADMIN_COPY.addQuestion);
    expect([...form.querySelectorAll('#admin-question-balloon option')].map((option) => option.textContent)).toEqual([
      'Challenge 1 (back left, by the jellyfish)',
      'Challenge 2 (back right)',
      'Challenge 3 (front left)',
      'Challenge 4 (front right)',
    ]);
    form.querySelector('#admin-question-balloon').value = '3';
    const text = form.querySelector('#admin-question-text');
    text.value = 'Which river flows past Basel?';
    text.dispatchEvent(new Event('input'));
    expect(form.querySelector('.admin-counter').textContent).toBe('29 / 160');
    ['Danube', 'Rhine', 'Rhone', 'Elbe'].forEach((word, index) => {
      form.querySelector(`#admin-question-option-${index + 1}`).value = word;
    });
    form.querySelector('input[name="admin-question-correct"][value="1"]').checked = true;
    form.querySelector('#admin-question-published').checked = false;
    form.querySelector('.card__button').click();
    await flush();
    expect(api.adminCreate).toHaveBeenCalledWith('questions', { balloon: 3, body: 'Which river flows past Basel?', options: ['Danube', 'Rhine', 'Rhone', 'Elbe'], correct: 1, published: false });
    // A full balloon: the line, no call.
    api.adminCreate.mockClear();
    const again = root.querySelector('.admin-form');
    again.querySelector('#admin-question-balloon').value = '4';
    again.querySelector('#admin-question-text').value = 'One more?';
    [1, 2, 3, 4].forEach((n) => {
      again.querySelector(`#admin-question-option-${n}`).value = `Answer ${n}`;
    });
    again.querySelector('.card__button').click();
    await flush();
    expect(api.adminCreate).not.toHaveBeenCalled();
    expect(again.querySelector('.account__error').textContent).toBe('Challenge 4 has its 10 questions.');
    // Edit loads the question into the form; Save patches it.
    root.querySelector('.admin-balloon[data-balloon="2"] .admin-question button').click();
    const edit = root.querySelector('.admin-form');
    expect(edit.querySelector('h2').textContent).toBe(ADMIN_COPY.editQuestion);
    expect(edit.querySelector('#admin-question-balloon').disabled).toBe(true);
    expect(edit.querySelector('#admin-question-text').value).toBe('Callisto is a herbicide for which crop above all?');
    expect(edit.querySelector('#admin-question-option-2').value).toBe('Maize');
    expect(edit.querySelector('input[name="admin-question-correct"][value="1"]').checked).toBe(true);
    edit.querySelector('#admin-question-option-4').value = 'Wheat';
    edit.querySelector('.card__button').click();
    await flush();
    expect(api.adminUpdate).toHaveBeenCalledWith('questions', { id: 21, body: 'Callisto is a herbicide for which crop above all?', options: ['Rice', 'Maize', 'Cotton', 'Wheat'], correct: 1, published: true });
  });

  it('saves the open window and the team size cap, and says the game is open', async () => {
    const api = await open();
    await goTo('settings');
    expect(root.querySelector('.admin-status').textContent).toBe(ADMIN_COPY.isOpen);
    root.querySelector('#admin-cap').value = '25';
    root.querySelector('#admin-closes').value = '';
    root.querySelector('.admin-settings .card__button').click();
    await flush();
    expect(api.adminUpdate).toHaveBeenCalledWith('settings', { opensAt: '2026-11-24T09:00:00.000Z', closesAt: '', maxTeamMembers: 25 });
    expect(root.querySelector('.admin-status').textContent).toBe(`${ADMIN_COPY.saved} ${ADMIN_COPY.isOpen}`);
  });

  it('says when the open window would open after it closes (Plan 4b)', async () => {
    const api = fakeApi({ adminUpdate: vi.fn(async () => ({ status: 400, body: { error: 'window' } })) });
    await open(api);
    await goTo('settings');
    root.querySelector('.admin-settings .card__button').click();
    await flush();
    expect(root.querySelector('.admin-settings .account__error').textContent).toBe(ADMIN_COPY.badWindow);
  });

  it('shows the game logo with its name as the alt text (Plan 4b)', async () => {
    await open();
    expect(root.querySelector('.page-header__logo').getAttribute('alt')).toBe(TITLE_COPY.name);
  });

  it('downloads the report with the session', async () => {
    URL.createObjectURL = vi.fn(() => 'blob:report');
    URL.revokeObjectURL = vi.fn();
    const clicks = vi.spyOn(HTMLAnchorElement.prototype, 'click').mockImplementation(() => {});
    const fetchFn = vi.fn(async () => new Response('﻿name\r\n', { status: 200 }));
    await open(fakeApi(), { fetchFn });
    await goTo('report');
    root.querySelector('.admin-settings .card__button').click();
    await flush();
    expect(fetchFn).toHaveBeenCalledWith('/api/report.csv', { credentials: 'same-origin', cache: 'no-store' });
    expect(clicks).toHaveBeenCalledTimes(1);
    expect(clicks.mock.contexts[0].download).toBe(config.report.fileName);
    expect(root.querySelector('.admin-status').textContent).toBe(ADMIN_COPY.downloaded);
    clicks.mockRestore();
  });
});

describe('mountAdminPage: Notes', () => {
  it('shows the title, the counts, and a row each with Remove or Restore', async () => {
    await open();
    await goTo('thanks');
    expect(root.querySelector('h1').textContent).toBe('Thank-you notes');
    expect(root.querySelector('.page-panel').textContent).toContain('1 shown in the game · 1 removed');
    const rows = [...root.querySelectorAll('.admin-table tbody tr')];
    expect(rows).toHaveLength(2);
    expect([...rows[0].cells].slice(0, 2).map((cell) => cell.textContent)).toEqual(['<b>hi</b> and thanks', 'Lucia Romero · DM Argentina']);
    expect(rows[0].cells[3].textContent).toBe('Remove');
    expect(rows[1].classList.contains('is-removed')).toBe(true);
    expect(rows[1].cells[3].textContent).toContain('Removed by Ana Silva');
    expect(rows[1].cells[3].textContent).toContain('Restore');
  });

  it('sets a note body as text, never as markup', async () => {
    await open();
    await goTo('thanks');
    const cell = root.querySelector('.admin-table tbody tr').cells[0];
    expect(cell.querySelector('b')).toBeNull();
    expect(cell.textContent).toBe('<b>hi</b> and thanks');
  });

  it('removes a note with Remove and redraws its row, then restores it', async () => {
    const api = await open();
    await goTo('thanks');
    root.querySelector('.admin-table tbody tr button').click();
    await flush();
    expect(api.adminUpdate).toHaveBeenCalledWith('thanks', { id: 2, removed: true });
    const row = root.querySelector('.admin-table tbody tr');
    expect(row.classList.contains('is-removed')).toBe(true);
    expect(row.cells[3].textContent).toContain('Removed by Org Admin');
    expect(root.querySelector('.page-panel').textContent).toContain('0 shown in the game · 2 removed');
    row.querySelector('button').click();
    await flush();
    expect(api.adminUpdate).toHaveBeenLastCalledWith('thanks', { id: 2, removed: false });
    expect(root.querySelector('.admin-table tbody tr').classList.contains('is-removed')).toBe(false);
  });

  it('says so when Remove fails, and leaves the row as it was', async () => {
    const api = await open();
    api.adminUpdate.mockImplementationOnce(async () => ({ status: 500, body: null }));
    await goTo('thanks');
    root.querySelector('.admin-table tbody tr button').click();
    await flush();
    expect(root.querySelector('.page-panel [role="alert"]').textContent).toBe("That did not work. Try again in a moment.");
    expect(root.querySelector('.admin-table tbody tr').classList.contains('is-removed')).toBe(false);
  });
});
