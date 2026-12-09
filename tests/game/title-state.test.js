import { describe, it, expect } from 'vitest';
import { titleView } from '../../src/game/title-state.js';

const now = new Date('2026-12-01T12:00:00Z');
const open = { opensAt: '2026-11-24T09:00:00.000Z', closesAt: '2026-12-07T18:00:00.000Z', maxTeamMembers: 20 };
const later = { ...open, opensAt: '2026-12-07T09:00:00.000Z' };
const gauchos = { id: 't1', name: 'DM Argentina', nickname: 'Los Gauchos', rank: 4 };
const me = (role = 'player', team = gauchos, settings = open) => ({ player: { id: 'p1', name: 'Ana Silva', role }, team, settings, news: { latestId: 2 } });

describe('titleView', () => {
  it('shows a logged-in player their rank in the panel (the console has its own view, Plan 4f)', () => {
    expect(titleView({ mode: 'in', me: me() }, now)).toEqual({
      window: 'open',
      windowDate: null,
      startEnabled: true,
      status: null,
      you: 'rank',
      teamId: 't1',
    });
  });

  it('shows a visitor without a session "Log in to see your rank."', () => {
    const view = titleView({ mode: 'out', me: { player: null, team: null, settings: open, news: { latestId: 1 } } }, now);
    expect(view).toEqual({ window: 'open', windowDate: null, startEnabled: true, status: null, you: 'log-in', teamId: null });
  });

  it('greys Start before the window opens and after it closes, except for admins', () => {
    expect(titleView({ mode: 'in', me: me('player', gauchos, later) }, now)).toMatchObject({
      window: 'before',
      windowDate: later.opensAt,
      startEnabled: false,
      status: 'before',
    });
    expect(titleView({ mode: 'in', me: me('admin', gauchos, later) }, now)).toMatchObject({ startEnabled: true, status: 'before' });
    expect(titleView({ mode: 'out', me: { settings: later } }, now).startEnabled).toBe(false);
    const closed = titleView({ mode: 'in', me: me() }, new Date('2026-12-08T00:00:00Z'));
    expect(closed).toMatchObject({ window: 'after', windowDate: open.closesAt, startEnabled: false, status: 'after' });
  });

  it('offline: the practice line, Start on, no rank in the panel', () => {
    expect(titleView({ mode: 'offline', me: me('player', gauchos, later) }, now)).toMatchObject({
      window: 'open',
      startEnabled: true,
      status: 'offline',
      you: null,
      teamId: null,
    });
    expect(titleView({ mode: 'offline', me: null }, now)).toMatchObject({ status: 'offline' });
  });

  it('gives a player without a team no team id for the panel', () => {
    expect(titleView({ mode: 'in', me: me('player', null) }, now)).toMatchObject({ you: 'rank', teamId: null });
  });
});
