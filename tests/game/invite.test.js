import { describe, it, expect } from 'vitest';
import { takeJoinCode, inviteState } from '../../src/game/invite.js';

const team = (extra = {}) => ({ id: 't1', name: 'DM Argentina', nickname: null, icon: 'compass', color: '#eb8200', members: 3, full: false, ...extra });

describe('takeJoinCode', () => {
  it('reads and normalizes the code and keeps the other parameters', () => {
    expect(takeJoinCode('?join=k7qm2p&debug')).toEqual({ code: 'K7QM2P', search: '?debug' });
    expect(takeJoinCode('?low&join=K7QM2P&season=off')).toEqual({ code: 'K7QM2P', search: '?low&season=off' });
  });

  it('gives an empty search when nothing else remains', () => {
    expect(takeJoinCode('?join=K7QM2P')).toEqual({ code: 'K7QM2P', search: '' });
  });

  it('gives no code when there is no join parameter, and leaves the search alone', () => {
    expect(takeJoinCode('?debug')).toEqual({ code: null, search: '?debug' });
    expect(takeJoinCode('')).toEqual({ code: null, search: '' });
  });

  it('drops a join that is not a code', () => {
    expect(takeJoinCode('?join=bad')).toEqual({ code: null, search: '' });
    expect(takeJoinCode('?join=bad&debug')).toEqual({ code: null, search: '?debug' });
  });

  it('never throws on a part that does not decode', () => {
    expect(takeJoinCode('?x=%E0&join=%E0')).toEqual({ code: null, search: '?x=%E0' });
  });
});

describe('inviteState', () => {
  const inAccount = (myTeam = null) => ({ mode: 'in', me: { player: { id: 'p1' }, team: myTeam } });

  it('is unknown without a preview, before anything else', () => {
    expect(inviteState({ account: inAccount(), preview: null })).toBe('unknown');
    expect(inviteState({ account: { mode: 'out', me: null }, preview: null })).toBe('unknown');
  });

  it('is full for a full team, even logged out or in a team', () => {
    expect(inviteState({ account: inAccount(), preview: team({ full: true }) })).toBe('full');
    expect(inviteState({ account: { mode: 'out', me: { player: null, team: null } }, preview: team({ full: true }) })).toBe('full');
    expect(inviteState({ account: inAccount(team({ id: 't2' })), preview: team({ full: true }) })).toBe('full');
  });

  it('is login when logged out', () => {
    expect(inviteState({ account: { mode: 'out', me: { player: null, team: null } }, preview: team() })).toBe('login');
  });

  it("the player's own team's link is member, even when it is full", () => {
    expect(inviteState({ account: inAccount(team()), preview: team() })).toBe('member');
    expect(inviteState({ account: inAccount(team()), preview: team({ full: true }) })).toBe('member');
  });

  it('is in-team when the player has a team', () => {
    expect(inviteState({ account: inAccount(team({ id: 't2' })), preview: team() })).toBe('in-team');
  });

  it('is join otherwise', () => {
    expect(inviteState({ account: inAccount(), preview: team() })).toBe('join');
  });
});
