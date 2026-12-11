import { describe, it, expect } from 'vitest';
import { rankPlayers, playerBoard, rankTeams, teamBoardRows, teamStanding } from '../../api/_lib/ranking.js';

const at = (minute) => new Date(Date.UTC(2026, 11, 7, 9, minute));
const row = (playerId, bestScore, minute, name = playerId, team = 'Enablement Team') => ({ playerId, name, team, bestScore, finishedAt: at(minute) });

describe('rankPlayers', () => {
  it('ranks by best score, ties to the earlier finish', () => {
    const ranked = rankPlayers([row('c', 6000, 5), row('a', 7100, 9), row('b', 6000, 2)]);
    expect(ranked.map((r) => [r.rank, r.playerId])).toEqual([
      [1, 'a'],
      [2, 'b'],
      [3, 'c'],
    ]);
  });

  it('breaks a full tie by player id, and never changes its input', () => {
    const rows = [row('b', 5000, 1), row('a', 5000, 1)];
    expect(rankPlayers(rows).map((r) => r.playerId)).toEqual(['a', 'b']);
    expect(rows.map((r) => r.playerId)).toEqual(['b', 'a']);
    expect(rows[0].rank).toBeUndefined();
  });
});

describe('playerBoard', () => {
  const ranked = rankPlayers(Array.from({ length: 60 }, (_, i) => row(`p${String(i).padStart(2, '0')}`, 9000 - i * 10, i)));

  it('lists the top rows in the contract shape', () => {
    const board = playerBoard(ranked, null, 50);
    expect(board.rows).toHaveLength(50);
    expect(board.rows[0]).toEqual({ rank: 1, name: 'p00', team: 'Enablement Team', bestScore: 9000 });
    expect(board.you).toBeNull();
  });

  it('adds the asking player, inside or below the top rows', () => {
    expect(playerBoard(ranked, 'p03', 50).you).toEqual({ rank: 4, bestScore: 8970 });
    expect(playerBoard(ranked, 'p55', 50).you).toEqual({ rank: 56, bestScore: 8450 });
    expect(playerBoard(ranked, 'nobody', 50).you).toBeNull();
  });
});

describe('rankTeams (team totals)', () => {
  const team = (id, total, finishers, members = finishers + 2, extra = {}) => ({
    id,
    name: `Team ${id}`,
    nickname: null,
    icon: 'anchor',
    color: '#00a0be',
    members,
    finishers,
    total,
    ...extra,
  });

  it('ranks teams with points by total, then scorers, then name', () => {
    const board = rankTeams([team('A', 9000, 2), team('B', 9000, 3), team('C', 12000, 1), team('D', 0, 0, 5), team('E', 0, 0, 2)]);
    expect(board.map((r) => [r.id, r.rank])).toEqual([
      ['C', 1],
      ['B', 2],
      ['A', 3],
      ['D', null],
      ['E', null],
    ]);
  });

  it("a single member's dive ranks a team", () => {
    expect(rankTeams([team('a', 400, 1)])[0].rank).toBe(1);
  });

  it('breaks a full tie by nickname or name, then id', () => {
    const board = rankTeams([team('x', 5000, 2, 4, { nickname: 'Beta' }), team('w', 5000, 2, 4, { nickname: 'alpha' }), team('y', 5000, 2, 4, { name: 'Alpha', id: 'z' })]);
    expect(board.map((r) => r.id)).toEqual(['w', 'z', 'x']);
  });

  it('never changes its input', () => {
    const rows = [team('a', 10, 1), team('b', 20, 1)];
    rankTeams(rows);
    expect(rows.map((r) => r.id)).toEqual(['a', 'b']);
    expect(rows[0].rank).toBeUndefined();
  });

  it('shows the contract fields only', () => {
    const [row] = teamBoardRows(rankTeams([team('a', 10, 3, 5)]));
    expect(row).toEqual({ id: 'a', rank: 1, name: 'Team a', nickname: null, icon: 'anchor', color: '#00a0be', members: 5, finishers: 3, total: 10 });
  });
});

describe('teamStanding (team totals)', () => {
  const base = { nickname: null, icon: 'wave', color: '#ffaa00' };
  const board = rankTeams([
    { id: 'C', name: 'Drupal', ...base, members: 9, finishers: 1, total: 12000 },
    { id: 'B', name: 'DM Argentina', nickname: 'Los Gauchos', icon: 'compass', color: '#eb8200', members: 12, finishers: 3, total: 9000 },
    { id: 'D', name: 'New Team', nickname: null, icon: 'kelp', color: '#9aa7b4', members: 5, finishers: 0, total: 0 },
  ]);

  it('gives the gap to the team above', () => {
    expect(teamStanding(board, 'B')).toEqual({
      rank: 2,
      total: 9000,
      members: 12,
      finishers: 3,
      behind: { team: { id: 'C', name: 'Drupal', nickname: null, icon: 'wave', color: '#ffaa00' }, points: 3000 },
    });
    expect(teamStanding(board, 'C').behind).toBeNull();
    expect(teamStanding(board, 'D')).toEqual({ rank: null, total: 0, members: 5, finishers: 0, behind: null });
    expect(teamStanding(board, 'missing')).toBeNull();
  });
});
