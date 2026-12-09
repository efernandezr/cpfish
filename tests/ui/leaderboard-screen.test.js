// @vitest-environment jsdom
import { describe, it, expect, beforeEach, afterEach } from 'vitest';
import { config } from '../../shared/config.js';
import { showLeaderboardScreen } from '../../src/ui/leaderboard-screen.js';
import { LEADERBOARD_COPY, teamsFootnote } from '../../src/ui/copy.js';

let root;
beforeEach(() => {
  root = document.createElement('div');
  document.body.append(root);
});
afterEach(() => root.remove());

const flush = () => new Promise((resolve) => setTimeout(resolve, 0));
const PLAYERS = {
  status: 200,
  body: {
    rows: [
      { rank: 1, name: 'Bo Lee', team: { name: 'Drupal', nickname: null, icon: 'wave', color: '#ffaa00' }, bestScore: 7100 },
      { rank: 2, name: 'Ana Silva', team: { name: 'DM Argentina', nickname: 'Los Gauchos', icon: 'compass', color: '#eb8200' }, bestScore: 6450 },
    ],
    you: { rank: 2, bestScore: 6450 },
  },
};
const TEAMS = {
  status: 200,
  body: {
    rows: [
      { id: 'drupal', rank: 1, name: 'Drupal', nickname: null, icon: 'wave', color: '#ffaa00', members: 9, finishers: 6, average: 5300, finishersNeeded: 0 },
      { id: 'gauchos', rank: 2, name: 'DM Argentina', nickname: 'Los Gauchos', icon: 'compass', color: '#eb8200', members: 12, finishers: 7, average: 5120, finishersNeeded: 0 },
      { id: 'coral', rank: null, name: 'DM Philippines', nickname: 'Coral Coders', icon: 'coral', color: '#fb4593', members: 6, finishers: 0, average: null, finishersNeeded: 3 },
    ],
  },
};
const OFFLINE = { status: 0, body: null };

// load answers from `answers` per view; every call is recorded.
function open(answers = { players: PLAYERS, teams: TEAMS }) {
  const calls = [];
  const closed = showLeaderboardScreen(root, {
    teams: config.teams,
    teamId: 'gauchos',
    load: async (view) => {
      calls.push(view);
      const answer = answers[view];
      return typeof answer === 'function' ? answer() : answer;
    },
  });
  return { closed, calls };
}
const cells = () => [...root.querySelectorAll('.board__table tbody tr')].map((row) => [...row.cells].map((cell) => cell.textContent));
const tab = (view) => root.querySelector(`[role="tab"][data-view="${view}"]`);

describe('showLeaderboardScreen', () => {
  it('opens on Players, says it is loading, then lists the board and marks the player row', async () => {
    const { calls } = open();
    expect(root.querySelector('.card__title').textContent).toBe(LEADERBOARD_COPY.title);
    expect(tab('players').getAttribute('aria-selected')).toBe('true');
    expect(document.activeElement).toBe(tab('players'));
    expect(root.querySelector('.board__message').textContent).toBe(LEADERBOARD_COPY.loading);
    await flush();
    expect(calls).toEqual(['players']);
    expect([...root.querySelectorAll('.board__table th')].map((th) => th.textContent)).toEqual(['Rank', 'Name', 'Team', 'Best score']);
    expect(cells()).toEqual([
      ['1', 'Bo Lee', 'Drupal', '7,100'],
      ['2', 'Ana Silva', 'Los Gauchos', '6,450'],
    ]);
    expect(root.querySelector('tbody .team-tile').style.width).toBe('22px');
    const you = root.querySelector('tr.is-you');
    expect(you.cells[1].textContent).toBe('Ana Silva');
    expect(you.getAttribute('aria-current')).toBe('true');
    expect(root.querySelector('.board__you')).toBeNull();
  });

  it('adds the player own rank under the list when it is below the top rows', async () => {
    open({ players: { status: 200, body: { ...PLAYERS.body, you: { rank: 56, bestScore: 3000 } } } });
    await flush();
    expect(root.querySelector('tr.is-you')).toBeNull();
    expect(root.querySelector('.board__you').textContent).toBe('You: rank 56, best score 3,000.');
  });

  it('switches to Teams by click or the arrow keys: tiles, both names, finishers of members, average or needs N more', async () => {
    const { calls } = open();
    await flush();
    expect(root.querySelector('.board__footnote').hidden).toBe(true);
    tab('teams').click();
    await flush();
    expect(tab('teams').getAttribute('aria-selected')).toBe('true');
    expect(tab('players').tabIndex).toBe(-1);
    expect([...root.querySelectorAll('.board__table th')].map((th) => th.textContent)).toEqual(['Rank', 'Team', 'Finished', 'Average']);
    expect(cells()).toEqual([
      ['1', 'Drupal', '6 of 9', '5,300'],
      ['2', 'Los GauchosDM Argentina', '7 of 12', '5,120'],
      ['', 'Coral CodersDM Philippines', '0 of 6', 'needs 3 more'],
    ]);
    expect(root.querySelector('tr.is-you').cells[1].textContent).toContain('Los Gauchos');
    expect(root.querySelector('tbody .team-tile').style.width).toBe('32px');
    expect(root.querySelector('.board__footnote').hidden).toBe(false);
    expect(root.querySelector('.board__footnote').textContent).toBe(teamsFootnote(config.teams.minFinishers));
    tab('teams').dispatchEvent(new KeyboardEvent('keydown', { code: 'ArrowRight', bubbles: true }));
    await flush();
    expect(document.activeElement).toBe(tab('players'));
    expect(calls).toEqual(['players', 'teams', 'players']);
  });

  it('says the board is empty before anyone finished', async () => {
    open({ players: { status: 200, body: { rows: [], you: null } } });
    await flush();
    expect(root.querySelector('.board__message').textContent).toBe(LEADERBOARD_COPY.empty);
  });

  it('shows the offline line with Try again, which asks again', async () => {
    const answers = [OFFLINE, PLAYERS];
    const { calls } = open({ players: () => answers.shift(), teams: TEAMS });
    await flush();
    expect(root.querySelector('.board__message').textContent).toBe(LEADERBOARD_COPY.offline);
    root.querySelector('[data-action="retry"]').click();
    await flush();
    expect(calls).toEqual(['players', 'players']);
    expect(cells()).toHaveLength(2);
  });

  it('treats a page that is not a board (pnpm dev answers with HTML) as offline', async () => {
    open({ players: { status: 200, body: null } });
    await flush();
    expect(root.querySelector('.board__message').textContent).toBe(LEADERBOARD_COPY.offline);
  });

  it('ignores a slow answer for a tab the player already left', async () => {
    let release;
    const slow = new Promise((resolve) => {
      release = resolve;
    });
    open({ players: () => slow, teams: TEAMS });
    tab('teams').click();
    await flush();
    release(PLAYERS);
    await flush();
    expect(cells()[0]).toEqual(['1', 'Drupal', '6 of 9', '5,300']);
  });

  it('closes on Back or Escape', async () => {
    const first = open();
    root.querySelector('[data-action="back"]').click();
    await expect(first.closed).resolves.toBeUndefined();
    const second = open();
    document.dispatchEvent(new KeyboardEvent('keydown', { code: 'Escape' }));
    await expect(second.closed).resolves.toBeUndefined();
    expect(root.children).toHaveLength(0);
  });
});
