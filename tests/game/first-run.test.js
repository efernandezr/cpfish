import { describe, it, expect } from 'vitest';
import { FIRST_RUN_STEPS, firstRunStart, afterAccount, teamNote, afterTeam, accountTab, howToPlayFirst, orderTeams } from '../../src/game/first-run.js';

const flags = [
  { marked: false, heldPlayer: false },
  { marked: true, heldPlayer: false },
  { marked: false, heldPlayer: true },
  { marked: true, heldPlayer: true },
];

describe('first-run rules', () => {
  it('counts four steps', () => {
    expect(FIRST_RUN_STEPS).toEqual({ welcome: 1, you: 2, team: 3, howto: 4, total: 4 });
  });

  it('firstRunStart never shows the first run to a logged-in player with a team', () => {
    for (const f of flags) expect(firstRunStart({ mode: 'in', hasTeam: true, ...f })).toBe('title');
  });

  it('the session decides before the mark', () => {
    expect(firstRunStart({ mode: 'in', hasTeam: false, marked: true, heldPlayer: true })).toBe('team');
    expect(firstRunStart({ mode: 'in', hasTeam: false, marked: false, heldPlayer: false })).toBe('team');
    expect(firstRunStart({ mode: 'out', hasTeam: false, marked: false, heldPlayer: false })).toBe('welcome');
  });

  it('an unknown mode throws', () => {
    expect(() => firstRunStart({ mode: 'weird', hasTeam: false, marked: false, heldPlayer: false })).toThrow();
    expect(() => firstRunStart({ hasTeam: false, marked: false, heldPlayer: false })).toThrow();
  });

  it('the server out of reach gives the title', () => {
    for (const f of flags) expect(firstRunStart({ mode: 'offline', hasTeam: false, ...f })).toBe('title');
  });

  it('a browser that held a player or finished the first run gets the title', () => {
    expect(firstRunStart({ mode: 'out', hasTeam: false, marked: true, heldPlayer: false })).toBe('title');
    expect(firstRunStart({ mode: 'out', hasTeam: false, marked: false, heldPlayer: true })).toBe('title');
  });

  it('afterAccount follows the team and the invite', () => {
    expect(afterAccount({ hasTeam: true, invite: null })).toBe('title');
    expect(afterAccount({ hasTeam: true, invite: 'in-team' })).toBe('invite-card');
    expect(afterAccount({ hasTeam: true, invite: 'member' })).toBe('invite-card');
    expect(afterAccount({ hasTeam: false, invite: 'join' })).toBe('join');
    expect(afterAccount({ hasTeam: true, invite: 'full' })).toBe('invite-card');
    expect(afterAccount({ hasTeam: true, invite: 'unknown' })).toBe('invite-card');
    for (const invite of ['full', 'unknown', null]) expect(afterAccount({ hasTeam: false, invite })).toBe('team');
  });

  it('teamNote, afterTeam, accountTab and howToPlayFirst', () => {
    expect(teamNote('full')).toBe('full');
    expect(teamNote('unknown')).toBe('unknown');
    expect(teamNote('join')).toBeNull();
    expect(teamNote(null)).toBeNull();
    expect(afterTeam({ marked: false })).toBe('howto');
    expect(afterTeam({ marked: true })).toBe('title');
    expect(accountTab({ marked: false, heldPlayer: false })).toBe('register');
    expect(accountTab({ marked: true, heldPlayer: false })).toBe('login');
    expect(accountTab({ marked: false, heldPlayer: true })).toBe('login');
    expect(howToPlayFirst({ marked: false })).toBe(true);
    expect(howToPlayFirst({ marked: true })).toBe(false);
  });

  it('orderTeams puts teams with room first, the fullest first, then by name', () => {
    const rows = [
      { id: 'a', name: 'Alpha', members: 3, full: false },
      { id: 'b', name: 'Bravo', members: 16, full: false },
      { id: 'c', name: 'Charlie', members: 7, full: true },
      { id: 'd', name: 'Able', members: 16, full: false },
    ];
    expect(orderTeams(rows).map((r) => r.id)).toEqual(['d', 'b', 'a', 'c']);
    expect(rows.map((r) => r.id)).toEqual(['a', 'b', 'c', 'd']);
  });
});
