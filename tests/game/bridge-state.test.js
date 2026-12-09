import { describe, it, expect } from 'vitest';
import { bridgeView } from '../../src/game/bridge-state.js';

const now = new Date('2026-12-01T12:00:00Z');
const open = { opensAt: '2026-11-24T09:00:00.000Z', closesAt: '2026-12-07T18:00:00.000Z', maxTeamMembers: 20 };
const later = { ...open, opensAt: '2026-12-07T09:00:00.000Z' };
const drupal = { id: 't2', name: 'Drupal', nickname: null, icon: 'wave', color: '#ffaa00' };
const gauchos = { id: 't1', name: 'DM Argentina', nickname: 'Los Gauchos', icon: 'compass', color: '#eb8200', rank: 4, average: 5120, behind: { team: drupal, points: 180 } };
const top = { ...gauchos, rank: 1, average: 6020, behind: null };
const unranked = { ...gauchos, rank: null, average: null, behind: { finishersNeeded: 1 } };
const me = (team = gauchos, settings = open, role = 'player') => ({ player: { id: 'p1', name: 'Ana Silva', role }, team, settings, news: { latestId: 2 } });

describe('bridgeView', () => {
  it('shows a ranked team online with the average and the points to the team above', () => {
    expect(bridgeView({ mode: 'in', me: me() }, now)).toEqual({
      state: 'ranked',
      status: 'online',
      player: { name: 'Ana Silva' },
      team: gauchos,
      detail: { kind: 'ranked', average: 5120, gap: 180, next: drupal },
    });
  });

  it('shows the top team with no team above', () => {
    expect(bridgeView({ mode: 'in', me: me(top) }, now).detail).toEqual({ kind: 'ranked', average: 6020, gap: 0, next: null });
  });

  it('shows an unranked team with the finishers it still needs', () => {
    expect(bridgeView({ mode: 'in', me: me(unranked) }, now)).toMatchObject({ state: 'unranked', status: 'online', detail: { kind: 'unranked', needed: 1 } });
    expect(bridgeView({ mode: 'in', me: me({ ...unranked, behind: null }) }, now).detail).toEqual({ kind: 'unranked', needed: 0 });
  });

  it('shows a player without a team the no-team state', () => {
    expect(bridgeView({ mode: 'in', me: me(null) }, now)).toEqual({ state: 'no-team', status: 'online', player: { name: 'Ana Silva' }, team: null, detail: { kind: 'no-team' } });
  });

  it('shows standby before the window opens and after it closes, with the team as it stands, admins included', () => {
    expect(bridgeView({ mode: 'in', me: me(gauchos, later) }, now)).toMatchObject({ state: 'standby', status: 'standby', team: gauchos, detail: { kind: 'before', date: later.opensAt } });
    expect(bridgeView({ mode: 'in', me: me(gauchos, later, 'admin') }, now).state).toBe('standby');
    expect(bridgeView({ mode: 'in', me: me() }, new Date('2026-12-08T00:00:00Z')).detail).toEqual({ kind: 'after', date: open.closesAt });
    expect(bridgeView({ mode: 'in', me: me(null, later) }, now)).toMatchObject({ state: 'standby', team: null });
  });

  it('shows offline from the cached copy, whatever its window or team', () => {
    expect(bridgeView({ mode: 'offline', me: me(gauchos, later) }, now)).toEqual({
      state: 'offline',
      status: 'offline',
      player: { name: 'Ana Silva' },
      team: gauchos,
      detail: { kind: 'offline' },
    });
    expect(bridgeView({ mode: 'offline', me: me(null) }, now)).toMatchObject({ state: 'offline', team: null });
  });

  it('shows a guest to a visitor without a session, and offline without a cached copy', () => {
    const guest = { state: 'guest', status: 'guest', player: null, team: null, detail: null };
    expect(bridgeView({ mode: 'out', me: { player: null, team: null, settings: open, news: { latestId: 1 } } }, now)).toEqual(guest);
    expect(bridgeView({ mode: 'offline', me: null }, now)).toEqual(guest);
    expect(bridgeView({ mode: 'out', me: me() }, now)).toEqual(guest);
  });
});
