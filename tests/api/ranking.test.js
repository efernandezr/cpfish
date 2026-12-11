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

describe('rankTeams (Plan 4)', () => {
  const team = (id, finishers, average, thirdMinute = null, extra = {}) => ({
    id,
    name: `Team ${id}`,
    nickname: null,
    icon: 'anchor',
    color: '#00a0be',
    members: finishers + 2,
    finishers,
    average,
    thirdFinishAt: thirdMinute === null ? null : at(thirdMinute),
    ...extra,
  });

  it('ranks teams with 3 finishers by average, the others after them with finishersNeeded', () => {
    const board = rankTeams([team('a', 2, 9000), team('b', 3, 5120, 4), team('c', 5, 5300, 2), team('d', 0, null)], 3);
    expect(board.map((row) => [row.id, row.rank, row.average, row.finishersNeeded])).toEqual([
      ['c', 1, 5300, 0],
      ['b', 2, 5120, 0],
      ['a', null, null, 1],
      ['d', null, null, 3],
    ]);
  });

  it('breaks an equal average by more finishers, then the earlier third finish, then the name', () => {
    const board = rankTeams([
      team('late', 3, 5000, 9),
      team('early', 3, 5000, 1),
      team('more', 4, 5000, 20),
      team('z', 3, 5000, 1, { name: 'Zeta' }),
    ], 3);
    expect(board.map((row) => row.id)).toEqual(['more', 'early', 'z', 'late']);
    expect(board.map((row) => row.rank)).toEqual([1, 2, 3, 4]);
  });

  it('orders the unranked by finishers, then members, then nickname or name', () => {
    const board = rankTeams([
      team('x', 1, 100, null, { members: 2, nickname: 'Beta' }),
      team('y', 1, 100, null, { members: 9 }),
      team('w', 1, 100, null, { members: 2, nickname: 'alpha' }),
      team('v', 2, 100),
    ], 3);
    expect(board.map((row) => row.id)).toEqual(['v', 'y', 'w', 'x']);
  });

  it('never changes its input', () => {
    const rows = [team('a', 3, 10, 1), team('b', 3, 20, 2)];
    rankTeams(rows, 3);
    expect(rows.map((row) => row.id)).toEqual(['a', 'b']);
    expect(rows[0].rank).toBeUndefined();
  });

  it('shows the contract fields only', () => {
    const [row] = teamBoardRows(rankTeams([team('a', 3, 10, 1)], 3));
    expect(row).toEqual({ id: 'a', rank: 1, name: 'Team a', nickname: null, icon: 'anchor', color: '#00a0be', members: 5, finishers: 3, average: 10, finishersNeeded: 0 });
  });
});

describe('teamStanding (Plan 4)', () => {
  const board = rankTeams(
    [
      { id: 'drupal', name: 'Drupal', nickname: null, icon: 'wave', color: '#ffaa00', members: 9, finishers: 6, average: 5300, thirdFinishAt: at(1) },
      { id: 'gauchos', name: 'DM Argentina', nickname: 'Los Gauchos', icon: 'compass', color: '#eb8200', members: 12, finishers: 7, average: 5120, thirdFinishAt: at(2) },
      { id: 'new', name: 'New Team', nickname: null, icon: 'kelp', color: '#9aa7b4', members: 4, finishers: 2, average: 3000, thirdFinishAt: null },
    ],
    3,
  );

  it('says how far behind the team just above a ranked team is', () => {
    expect(teamStanding(board, 'gauchos')).toEqual({
      rank: 2,
      average: 5120,
      members: 12,
      finishers: 7,
      behind: { team: { id: 'drupal', name: 'Drupal', nickname: null, icon: 'wave', color: '#ffaa00' }, points: 180 },
    });
  });

  it('has no behind line for the first team, and finishersNeeded for an unranked one', () => {
    expect(teamStanding(board, 'drupal').behind).toBeNull();
    expect(teamStanding(board, 'new')).toEqual({ rank: null, average: null, members: 4, finishers: 2, behind: { finishersNeeded: 1 } });
    expect(teamStanding(board, 'missing')).toBeNull();
  });
});
