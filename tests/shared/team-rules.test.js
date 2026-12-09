import { describe, it, expect } from 'vitest';
import { config } from '../../shared/config.js';
import { TEAM_ICON_IDS } from '../../shared/team-icons.js';
import { cleanTeamName, teamNameKey, validTeamName, validNickname, validIcon, validColor, teamDisplayName, teamSubName } from '../../shared/team-rules.js';
import { windowState } from '../../shared/game-window.js';

describe('team rules', () => {
  it('lists the 20 icons of the spec, in its order', () => {
    expect(TEAM_ICON_IDS).toEqual([
      'anchor', 'lighthouse', 'wave', 'shell', 'starfish', 'crab', 'octopus', 'whale-tail', 'dolphin', 'turtle',
      'seahorse', 'jellyfish', 'submarine', 'ship-wheel', 'compass', 'buoy', 'coral', 'kelp', 'pearl', 'trident',
    ]);
  });

  it('cleans and keys a team name like a player name', () => {
    expect(cleanTeamName('  DM   Argentina ')).toBe('DM Argentina');
    expect(teamNameKey(' dm ARGENTINA')).toBe('dm argentina');
  });

  it('takes a functional name of 2 to 40 characters and a nickname of 2 to 24', () => {
    expect(validTeamName('DM', config)).toBe(true);
    expect(validTeamName('x'.repeat(40), config)).toBe(true);
    expect(validTeamName('D', config)).toBe(false);
    expect(validTeamName('x'.repeat(41), config)).toBe(false);
    expect(validTeamName('DM​Argentina', config)).toBe(false);
    expect(validNickname('Los Gauchos', config)).toBe(true);
    expect(validNickname('x'.repeat(24), config)).toBe(true);
    expect(validNickname('x'.repeat(25), config)).toBe(false);
    expect(validNickname('L', config)).toBe(false);
    expect(validNickname(null, config)).toBe(false);
  });

  it('takes only the 20 icon ids and the 8 colors', () => {
    expect(validIcon('ship-wheel')).toBe(true);
    expect(validIcon('ship wheel')).toBe(false);
    expect(validIcon('rocket')).toBe(false);
    expect(validColor('#eb8200', config)).toBe(true);
    expect(validColor('#EB8200', config)).toBe(false);
    expect(validColor('red', config)).toBe(false);
  });

  it('shows the nickname large with the functional name under it, or the functional name alone', () => {
    const gauchos = { name: 'DM Argentina', nickname: 'Los Gauchos' };
    const drupal = { name: 'Drupal', nickname: null };
    expect([teamDisplayName(gauchos), teamSubName(gauchos)]).toEqual(['Los Gauchos', 'DM Argentina']);
    expect([teamDisplayName(drupal), teamSubName(drupal)]).toEqual(['Drupal', '']);
    expect(teamDisplayName(null)).toBe('');
  });
});

describe('windowState', () => {
  const at = (iso) => new Date(iso);
  const settings = { opensAt: '2026-11-24T09:00:00.000Z', closesAt: '2026-12-07T18:00:00.000Z' };

  it('is open without dates, and between the two dates', () => {
    expect(windowState({ opensAt: null, closesAt: null }, at('2026-10-02T12:00:00Z'))).toBe('open');
    expect(windowState(settings, at('2026-11-24T09:00:00Z'))).toBe('open');
    expect(windowState(settings, at('2026-12-07T17:59:59Z'))).toBe('open');
  });

  it('is before until it opens and after once it closes', () => {
    expect(windowState(settings, at('2026-11-24T08:59:59Z'))).toBe('before');
    expect(windowState(settings, at('2026-12-07T18:00:00Z'))).toBe('after');
    expect(windowState({ opensAt: null, closesAt: settings.closesAt }, at('2026-12-08T00:00:00Z'))).toBe('after');
  });
});
