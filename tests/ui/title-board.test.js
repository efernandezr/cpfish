// @vitest-environment jsdom
import { describe, it, expect, vi } from 'vitest';
import { config } from '../../shared/config.js';
import { createTitleBoard } from '../../src/ui/title-board.js';
import { TITLE_BOARD_COPY, liveLine, leaderboardYou, noRankedTeams } from '../../src/ui/copy.js';
import { setLanguage, DICTIONARIES } from '../../src/ui/lang/index.js';

const flush = () => new Promise((resolve) => setTimeout(resolve, 0));
const team = (id, rank, average, nickname = null) => ({ id, rank, name: `Team ${id}`, nickname, icon: 'wave', color: '#00a0be', members: 6, finishers: rank ? 3 : 1, total: average });
const TEAMS = { rows: [team('a', 1, 6020, 'Samba Squad'), ...Array.from({ length: 5 }, (_, i) => team(`r${i}`, i + 2, 5000 - i)), team('u', null, null)] };
const player = (rank, name, score) => ({ rank, name, team: { name: 'Team a', nickname: 'Samba Squad', icon: 'wave', color: '#00a0be' }, bestScore: score });
const PLAYERS = { rows: Array.from({ length: 7 }, (_, i) => player(i + 1, `Diver ${i + 1}`, 7850 - i * 100)), you: { rank: 12, bestScore: 6450 }, finishedDives: 214 };

function board(answers = { teams: { status: 200, body: TEAMS }, players: { status: 200, body: PLAYERS } }) {
  const load = vi.fn(async (view) => answers[view]);
  const onFull = vi.fn();
  const panel = createTitleBoard({ load, shown: config.teams.titlePanel, tileInk: config.teams.tileInk, onFull });
  document.body.append(panel.element);
  return { panel, load, onFull };
}
const rows = (panel, nth) => [...panel.element.querySelectorAll('.title-board__section')[nth].querySelectorAll('.title-board__row')];

describe('createTitleBoard', () => {
  it('shows the top 5 ranked teams and the top 5 players with the live line', async () => {
    const { panel } = board();
    panel.refresh();
    expect(panel.element.querySelector('.title-board__message').textContent).toBe(TITLE_BOARD_COPY.loading);
    await flush();
    expect(panel.element.querySelector('.title-board__live').textContent).toBe(liveLine(214));
    const teams = rows(panel, 0);
    expect(teams).toHaveLength(5);
    expect(teams[0].querySelector('.title-board__names').firstChild.textContent).toBe('Samba Squad');
    expect(teams[0].querySelector('.title-board__sub').textContent).toBe('Team a');
    expect(teams[0].querySelector('.team-tile').style.width).toBe('26px');
    expect(teams[0].querySelector('.title-board__score').textContent).toBe('6,020');
    const players = rows(panel, 1);
    expect(players).toHaveLength(5);
    expect(players[0].querySelector('.title-board__sub').textContent).toBe('Samba Squad');
    expect(players[0].querySelector('.team-tile').style.width).toBe('16px');
  });

  it('marks the player team and says their rank, or asks to log in', async () => {
    const { panel } = board();
    panel.setAccount({ you: 'rank', teamId: 'a' });
    await panel.refresh();
    expect(rows(panel, 0)[0].classList.contains('is-you')).toBe(true);
    expect(panel.element.querySelector('.title-board__you').textContent).toBe(leaderboardYou(12, 6450));
    panel.setAccount({ you: 'log-in', teamId: null });
    expect(panel.element.querySelector('.title-board__you').textContent).toBe(TITLE_BOARD_COPY.logIn);
  });

  it('shows the empty state before anyone finished, and the closed tag in place of the live line', async () => {
    const { panel } = board({ teams: { status: 200, body: { rows: [team('u', null, null)] } }, players: { status: 200, body: { rows: [], you: null, finishedDives: 0 } } });
    panel.setAccount({ you: 'rank', tag: 'opens 7 December' });
    await panel.refresh();
    expect(panel.element.querySelector('.title-board__message').textContent).toBe(TITLE_BOARD_COPY.empty);
    expect(panel.element.querySelector('.title-board__live').textContent).toBe('opens 7 December');
    expect(panel.element.querySelector('.title-board__you').textContent).toBe('');
  });

  it('says no team is ranked yet while players have finished', async () => {
    const { panel } = board({ teams: { status: 200, body: { rows: [team('u', null, null)] } }, players: { status: 200, body: PLAYERS } });
    await panel.refresh();
    expect(panel.element.querySelector('.title-board__section .title-board__message').textContent).toBe(noRankedTeams);
  });

  it('shows the offline state with Try again, which asks both views again', async () => {
    const { panel, load } = board({ teams: { status: 0, body: null }, players: { status: 200, body: PLAYERS } });
    await panel.refresh();
    expect(panel.element.querySelector('.title-board__message').textContent).toBe(TITLE_BOARD_COPY.offline);
    panel.element.querySelector('[data-action="retry"]').click();
    expect(load).toHaveBeenCalledTimes(4);
  });

  it('opens the full leaderboard from its link', () => {
    const { panel, onFull } = board();
    panel.element.querySelector('.title-board__full').click();
    expect(onFull).toHaveBeenCalled();
  });
});

describe('createTitleBoard, a language change', () => {
  it('redraws the words and the rows it has, with no new request', async () => {
    const { panel, load } = board();
    panel.refresh();
    await flush();
    panel.setAccount({ you: 'rank' });
    setLanguage('es');
    panel.relabel();
    expect(panel.element.querySelector('h2').textContent).toBe(DICTIONARIES.es['titleBoard.title']);
    expect(panel.element.querySelector('.title-board__full').textContent).toBe(DICTIONARIES.es['titleBoard.full']);
    expect(panel.element.querySelector('.title-board__live').textContent).toBe(liveLine(214));
    expect(rows(panel, 0)[0].querySelector('.title-board__score').textContent).toBe('6.020');
    expect(panel.element.querySelector('.title-board__you').textContent).toBe(leaderboardYou(12, 6450));
    expect(load).toHaveBeenCalledTimes(2);
    setLanguage('en');
  });
});
