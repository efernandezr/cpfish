// @vitest-environment jsdom
import { describe, it, expect, beforeEach, afterEach, vi } from 'vitest';
import { createBridgeConsole } from '../../src/ui/bridge-console.js';
import { BRIDGE } from '../../src/ui/copy.js';
import { setLanguage, DICTIONARIES } from '../../src/ui/lang/index.js';

let root;

beforeEach(() => {
  root = document.createElement('div');
  document.body.append(root);
});

afterEach(() => {
  root.remove();
  setLanguage('en');
});

const drupal = { id: 't2', name: 'Drupal', nickname: null, icon: 'wave', color: '#ffaa00' };
const gauchos = { id: 't1', name: 'DM Argentina', nickname: 'Los Gauchos', icon: 'compass', color: '#eb8200', rank: 4, total: 25600, behind: { team: drupal, points: 180 } };
const ana = { name: 'Ana Silva' };
const RANKED = { state: 'ranked', status: 'online', player: ana, team: gauchos, detail: { kind: 'ranked', total: 25600, gap: 180, next: drupal } };
const GUEST = { state: 'guest', status: 'guest', player: null, team: null, detail: null };
const text = (selector) => root.querySelector(selector)?.textContent;

describe('createBridgeConsole, title variant', () => {
  it('shows the header strip, the captain on the team color, the three lines and the log out link', () => {
    const console = createBridgeConsole(root, { variant: 'title' });
    console.setView(RANKED);
    const panel = root.querySelector('.bridge');
    expect(panel.className).toBe('bridge bridge--title');
    expect(panel.getAttribute('role')).toBe('group');
    expect(panel.getAttribute('aria-label')).toBe(BRIDGE.cardLabel);
    expect(panel.dataset.status).toBe('online');
    expect(text('.bridge__label')).toBe('BRIDGE');
    expect(text('.bridge__status-word')).toBe('ONLINE');
    expect(root.querySelector('.bridge__portrait').style.background).toBe('rgb(235, 130, 0)');
    expect(root.querySelector('.bridge__portrait svg')).not.toBeNull();
    expect(root.querySelector('.bridge__portrait').getAttribute('aria-hidden')).toBe('true');
    expect(text('.bridge__name')).toBe('CAPT. ANA SILVA');
    expect(text('.bridge__team')).toBe('LOS GAUCHOS · RANK 4');
    expect(root.querySelector('.bridge__team svg')).not.toBeNull();
    expect(text('.bridge__detail')).toBe('TOTAL 25,600 · 180 TO DRUPAL');
    expect(root.querySelector('.bridge__detail').dataset.tone).toBeUndefined();
    const logOut = root.querySelector('.bridge__footer button');
    expect(logOut.textContent).toBe(BRIDGE.logOut);
    expect(logOut.dataset.action).toBe('log-out');
    // No CSS uppercase: the capitals are in the copy, so a screen reader reads the name as a name.
    expect(root.querySelector('.bridge').style.textTransform).toBe('');
  });

  it('sets a name as text, never as markup', () => {
    const console = createBridgeConsole(root, { variant: 'title' });
    console.setView({ ...RANKED, player: { name: '<b>Ana</b>' } });
    expect(root.querySelector('.bridge__name b')).toBeNull();
    expect(text('.bridge__name')).toBe('CAPT. <B>ANA</B>');
  });

  it('shows the unranked, no-team, standby and offline details with their tones', () => {
    const console = createBridgeConsole(root, { variant: 'title' });
    console.setView({ state: 'unranked', status: 'online', player: ana, team: { ...gauchos, rank: null }, detail: { kind: 'unranked' } });
    expect(text('.bridge__team')).toBe('LOS GAUCHOS');
    expect(text('.bridge__detail')).toBe('NO POINTS YET · DIVE TO SCORE');
    console.setView({ state: 'no-team', status: 'online', player: ana, team: null, detail: { kind: 'no-team' } });
    expect(text('.bridge__team')).toBe('NO TEAM YET');
    expect(root.querySelector('.bridge__team svg')).toBeNull();
    expect(text('.bridge__detail')).toBe('PICK A TEAM TO RANK');
    expect(root.querySelector('.bridge__detail').dataset.tone).toBe('accent');
    expect(root.querySelector('.bridge__portrait').style.background).toBe('');
    console.setView({ state: 'standby', status: 'standby', player: ana, team: gauchos, detail: { kind: 'before', date: '2026-12-07T09:00:00.000Z' } });
    expect(text('.bridge__status-word')).toBe('STANDBY');
    expect(root.querySelector('.bridge').dataset.status).toBe('standby');
    expect(text('.bridge__detail')).toBe('TANK OPENS 7 DECEMBER');
    console.setView({ state: 'standby', status: 'standby', player: ana, team: gauchos, detail: { kind: 'after', date: '2026-12-07T18:00:00.000Z' } });
    expect(text('.bridge__detail')).toBe('TANK CLOSED 7 DECEMBER');
    console.setView({ state: 'offline', status: 'offline', player: ana, team: gauchos, detail: { kind: 'offline' } });
    expect(text('.bridge__status-word')).toBe('OFFLINE');
    expect(text('.bridge__detail')).toBe('PRACTICE ONLY · NOT RANKED');
    expect(root.querySelector('.bridge__detail').dataset.tone).toBe('warn');
  });

  it('shows a guest the prompt with Log in and Register, and reports the clicked action', () => {
    const onAction = vi.fn();
    const console = createBridgeConsole(root, { variant: 'title', onAction });
    console.setView(GUEST);
    const panel = root.querySelector('.bridge');
    expect(panel.classList.contains('bridge--guest')).toBe(true);
    expect(panel.getAttribute('aria-label')).toBe(BRIDGE.guestCardLabel);
    expect(text('.bridge__status-word')).toBe('NO CAPTAIN');
    expect(text('.bridge__guest-text')).toBe(BRIDGE.guest.text);
    expect(root.querySelector('.bridge__name')).toBeNull();
    expect(root.querySelector('.bridge__footer').children).toHaveLength(0);
    const buttons = [...root.querySelectorAll('button')];
    expect(buttons.map((node) => [node.textContent, node.dataset.action, node.className])).toEqual([
      ['Log in', 'login', 'bridge__pill'],
      ['Register', 'register', 'bridge__link'],
    ]);
    buttons[0].click();
    buttons[1].click();
    expect(onAction.mock.calls.map(([action]) => action)).toEqual(['login', 'register']);
    console.setView(RANKED);
    expect(panel.classList.contains('bridge--guest')).toBe(false);
    root.querySelector('.bridge__footer button').click();
    expect(onAction).toHaveBeenLastCalledWith('log-out');
  });

  it('links a player with a team to the team page, and nobody else', () => {
    const console = createBridgeConsole(root, { variant: 'title' });
    console.setView(RANKED);
    const link = root.querySelector('.bridge__footer a');
    expect(link.textContent).toBe(BRIDGE.teamPage);
    expect(link.getAttribute('href')).toBe('/team.html');
    expect([...root.querySelector('.bridge__footer').children].map((node) => node.tagName)).toEqual(['A', 'BUTTON']);
    console.setView({ state: 'no-team', status: 'online', player: ana, team: null, detail: { kind: 'no-team' } });
    expect(root.querySelector('.bridge__footer a')).toBeNull();
    console.setView({ state: 'offline', status: 'offline', player: ana, team: gauchos, detail: { kind: 'offline' } });
    expect(root.querySelector('.bridge__footer a')).toBeNull();
    console.setView({ state: 'standby', status: 'standby', player: ana, team: gauchos, detail: { kind: 'before', date: '2026-12-07T09:00:00.000Z' } });
    expect(root.querySelector('.bridge__footer a')).not.toBeNull();
    console.setView(GUEST);
    expect(root.querySelector('.bridge__footer a')).toBeNull();
  });

  it('names the team page link in every language', () => {
    for (const code of Object.keys(DICTIONARIES)) {
      expect(DICTIONARIES[code]['bridge.teamPage'], code).toBeTruthy();
    }
  });

  it('removes itself on dispose', () => {
    const console = createBridgeConsole(root, { variant: 'title' });
    console.dispose();
    expect(root.querySelector('.bridge')).toBeNull();
  });
});

const PIECES = [
  { id: 1, color: '#10c0c8', position: { x: 0, y: 2, z: -30 } },
  { id: 2, color: '#e0106a', position: { x: 30, y: 2, z: 0 } },
  { id: 3, color: '#ffb300', position: { x: 0, y: 2, z: 30 } },
  { id: 4, color: '#7ed957', position: { x: -200, y: 2, z: 0 } },
  { id: 5, color: '#9b6bff', position: { x: 0, y: 2, z: -6 } },
];
const SONAR = { rangeUnits: 60, refreshMs: 100, sweepSec: 4, pingSec: 1.8, flashMs: 400 };
const sub = (x, z, yaw = 0) => ({ position: { x, y: 3, z }, yaw });

describe('createBridgeConsole, dive variant', () => {
  let console;
  let timers;

  beforeEach(() => {
    vi.useFakeTimers();
    console = createBridgeConsole(root, { variant: 'dive', pieces: PIECES, sonar: SONAR });
  });

  afterEach(() => {
    console.dispose();
    vi.useRealTimers();
  });

  const blip = (id) => root.querySelector(`.sonar__blip[data-piece="${id}"]`);

  it('draws the sonar with one blip per piece in its color, the rows and an empty comms line', () => {
    const panel = root.querySelector('.bridge');
    expect(panel.className).toBe('bridge bridge--dive');
    expect(panel.getAttribute('aria-label')).toBe(BRIDGE.diveLabel);
    expect(panel.style.getPropertyValue('--sweep-sec')).toBe('4s');
    expect(panel.style.getPropertyValue('--ping-sec')).toBe('1.8s');
    const dial = root.querySelector('.sonar');
    expect(dial.getAttribute('role')).toBe('img');
    expect(dial.getAttribute('aria-label')).toBe('Sonar: 0 of 5 pieces found');
    expect(dial.querySelector('.sonar__sweep')).not.toBeNull();
    expect([...dial.querySelectorAll('.sonar__blip')].map((node) => [node.dataset.piece, node.style.getPropertyValue('--blip-color'), node.dataset.found])).toEqual([
      ['1', '#10c0c8', 'false'],
      ['2', '#e0106a', 'false'],
      ['3', '#ffb300', 'false'],
      ['4', '#7ed957', 'false'],
      ['5', '#9b6bff', 'false'],
    ]);
    expect(text('.bridge__muted')).toBe('PIECES');
    expect(text('.bridge__count')).toBe('0 / 5');
    const comms = root.querySelector('.bridge__comms');
    expect(comms.getAttribute('aria-live')).toBe('polite');
    expect(comms.textContent).toBe('');
    expect(root.querySelector('.bridge__header')).toBeNull();
    expect(root.querySelectorAll('button')).toHaveLength(0);
  });

  it('shows the captain, the team with its icon and the rank tag, and a guest diver', () => {
    console.setView(RANKED);
    expect(text('.bridge__name')).toBe('CAPT. ANA SILVA');
    expect(root.querySelector('.bridge__portrait').style.background).toBe('rgb(235, 130, 0)');
    expect(text('.bridge__team')).toBe('LOS GAUCHOS');
    expect(root.querySelector('.bridge__team svg')).not.toBeNull();
    expect(text('.bridge__rank')).toBe('RANK 4');
    console.setView({ ...RANKED, state: 'unranked', team: { ...gauchos, rank: null } });
    expect(text('.bridge__rank')).toBe('');
    console.setView({ state: 'no-team', status: 'online', player: ana, team: null, detail: { kind: 'no-team' } });
    expect(text('.bridge__team')).toBe('NO TEAM YET');
    console.setView(GUEST);
    expect(text('.bridge__name')).toBe('GUEST DIVER');
    expect(text('.bridge__team')).toBe('');
    expect(root.querySelector('.bridge').classList.contains('bridge--guest')).toBe(true);
  });

  it('places the blips around the sub, up being ahead, and pings the nearest missing piece', () => {
    console.setSonar(sub(0, 0), 1);
    expect(parseFloat(blip(1).style.left)).toBeCloseTo(50, 3);
    expect(parseFloat(blip(1).style.top)).toBeCloseTo(27, 3);
    expect(parseFloat(blip(2).style.left)).toBeCloseTo(73, 3);
    expect(parseFloat(blip(3).style.top)).toBeCloseTo(73, 3);
    expect(parseFloat(blip(4).style.left)).toBeCloseTo(4, 3);
    expect([1, 2, 3, 4, 5].map((id) => blip(id).dataset.ping)).toEqual(['false', 'false', 'false', 'false', 'true']);
    // A left turn: the piece that was ahead is now on the right.
    console.setSonar(sub(0, 0, Math.PI / 2), 2);
    expect(parseFloat(blip(1).style.left)).toBeCloseTo(73, 3);
  });

  it('moves the blips at most every refreshMs of tank time', () => {
    console.setSonar(sub(0, 0), 1);
    console.setSonar(sub(0, 0, Math.PI / 2), 1.05);
    expect(parseFloat(blip(1).style.left)).toBeCloseTo(50, 3);
    console.setSonar(sub(0, 0, Math.PI / 2), 1.1);
    expect(parseFloat(blip(1).style.left)).toBeCloseTo(73, 3);
  });

  it('marks a found piece solid, keeps its last place, counts it, relabels the dial and flashes the sweep once', () => {
    console.setSonar(sub(0, 0), 1);
    console.setFound([5]);
    expect(blip(5).dataset.found).toBe('true');
    expect(text('.bridge__count')).toBe('1 / 5');
    expect(root.querySelector('.sonar').getAttribute('aria-label')).toBe('Sonar: 1 of 5 pieces found');
    expect(root.querySelector('.sonar').classList.contains('is-flash')).toBe(true);
    vi.advanceTimersByTime(400);
    expect(root.querySelector('.sonar').classList.contains('is-flash')).toBe(false);
    const before = blip(5).style.top;
    // From (0, 20) the nearest missing piece is 3, at (0, 30); the found piece 5 stays where it was.
    console.setSonar(sub(0, 20), 2);
    expect(blip(5).style.top).toBe(before);
    expect(blip(5).dataset.ping).toBe('false');
    expect(blip(3).dataset.ping).toBe('true');
    // The same list again is no new find: no flash.
    console.setFound([5]);
    expect(root.querySelector('.sonar').classList.contains('is-flash')).toBe(false);
  });

  it('never flashes under reduced motion', () => {
    console.dispose();
    console = createBridgeConsole(root, { variant: 'dive', pieces: PIECES, sonar: SONAR, reducedMotion: true });
    console.setFound([1]);
    expect(root.querySelector('.sonar').classList.contains('is-flash')).toBe(false);
  });

  it('writes the comms line with the prefix from an event or a default, and clears it with null', () => {
    console.setView(RANKED);
    console.setComms({ kind: 'event', event: { type: 'started', name: 'Diego Herrera', at: 'x' } });
    expect(text('.bridge__comms')).toBe('COMMS › Diego Herrera is diving too');
    console.setComms({ kind: 'event', event: { type: 'finished', name: 'Diego Herrera', score: 6900, at: 'x' } });
    expect(text('.bridge__comms')).toBe('COMMS › Diego Herrera finished: 6,900');
    console.setComms({ kind: 'event', event: { type: 'rank', rank: 3, at: 'x' } });
    expect(text('.bridge__comms')).toBe('COMMS › Los Gauchos moved up to rank 3');
    console.setComms({ kind: 'gap', gap: 180, next: drupal });
    expect(text('.bridge__comms')).toBe('COMMS › 180 to pass Drupal');
    console.setComms({ kind: 'top' });
    expect(text('.bridge__comms')).toBe('COMMS › Top team');
    console.setComms({ kind: 'no-points', team: gauchos });
    expect(text('.bridge__comms')).toBe('COMMS › Los Gauchos has no points yet');
    console.setComms({ kind: 'no-team' });
    expect(text('.bridge__comms')).toBe('COMMS › No team yet. Your score still counts.');
    console.setComms({ kind: 'practice' });
    expect(text('.bridge__comms')).toBe('COMMS › Practice dive. Not ranked.');
    console.setComms({ kind: 'guest' });
    expect(text('.bridge__comms')).toBe('COMMS › Log in after this dive to save it');
    console.setComms(null);
    expect(text('.bridge__comms')).toBe('');
  });

  it('folds to the portrait row when collapsed', () => {
    console.setCollapsed(true);
    expect(root.querySelector('.bridge').classList.contains('is-collapsed')).toBe(true);
    console.setCollapsed(false);
    expect(root.querySelector('.bridge').classList.contains('is-collapsed')).toBe(false);
  });
});

describe('createBridgeConsole, a language change', () => {
  const es = DICTIONARIES.es;

  it('the title variant redraws its words from the last view', () => {
    const panel = createBridgeConsole(root, { variant: 'title' });
    panel.setView(RANKED);
    setLanguage('es');
    panel.relabel();
    expect(text('.bridge__label')).toBe(es['bridge.label']);
    expect(text('.bridge__status-word')).toBe(es['bridge.status.online']);
    expect(text('.bridge__detail')).toBe(BRIDGE.ranked(25600, 180, drupal));
    expect(text('.bridge__detail')).toContain('25.600');
  });

  it('the dive variant redraws its words and keeps the found pieces and the comms line', () => {
    const pieces = [1, 2, 3].map((id) => ({ id, color: '#fff', position: { x: id, y: 0, z: 0 } }));
    const panel = createBridgeConsole(root, { variant: 'dive', pieces, sonar: { sweepSec: 4, pingSec: 1, flashMs: 600, refreshMs: 100, range: 50 }, reducedMotion: true });
    panel.setView(RANKED);
    panel.setFound([2]);
    panel.setComms({ kind: 'top' });
    setLanguage('es');
    panel.relabel();
    expect(text('.bridge__muted')).toBe(es['bridge.pieces']);
    expect(text('.bridge__count')).toBe(BRIDGE.piecesCount(1, 3));
    expect(root.querySelector('.sonar__blip[data-piece="2"]').dataset.found).toBe('true');
    expect(text('.bridge__comms')).toBe(`${BRIDGE.comms.prefix}${es['bridge.comms.top']}`);
    expect(root.querySelector('.bridge').getAttribute('aria-label')).toBe(es['bridge.diveLabel']);
  });
});
