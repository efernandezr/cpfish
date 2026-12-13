// @vitest-environment jsdom
import { describe, it, expect, beforeEach, afterEach, vi } from 'vitest';
import { showHowToPlay } from '../../src/ui/how-to-play.js';
import { HOW_TO_PLAY, CONTROLS_KEYS } from '../../src/ui/copy.js';

let root;

beforeEach(() => {
  root = document.createElement('div');
  document.body.append(root);
});

afterEach(() => {
  // Closes a screen a test left open, so its document keydown listener does not survive it.
  while (root.querySelector('.howto')) document.dispatchEvent(new KeyboardEvent('keydown', { code: 'Escape', bubbles: true, cancelable: true }));
  root.remove();
});

const CONFIG = {
  scoring: { video: 1000, pestHit: 50, pestTouch: -25, goldenEgg: 250, ring: 25, chainRing: 50, quizCorrect: 100 },
  teams: { tileInk: '#04141f' },
  brand: { gameLogo: '/brand/game/logo.png', howToPlayArt: { mission: '/art-mission.jpg', win: '/art-win.jpg' } },
};
const PLAYER = { name: 'Ana Silva' };
const TEAM = { id: 4, name: 'DM Argentina', nickname: 'Los Gauchos', icon: 'starfish', color: '#eb8200' };

const show = (state, extra = {}) => showHowToPlay(root, { state, player: PLAYER, team: TEAM, config: CONFIG, ...extra });
const ids = () => [...root.querySelectorAll('.howto__actions button')].map((button) => button.dataset.id);
const button = (id) => root.querySelector(`.howto__actions [data-id="${id}"]`);
const texts = (selector) => [...root.querySelectorAll(selector)].map((node) => node.textContent);
const press = (code) => document.dispatchEvent(new KeyboardEvent('keydown', { code, bubbles: true, cancelable: true }));

describe('showHowToPlay', () => {
  it('lays out the header and three cards, with no steps', () => {
    show('first-dive');
    expect(root.querySelector('.howto__title').textContent).toBe('Your mission: discover our 2026');
    expect(root.querySelector('.howto__logo').getAttribute('src')).toBe('/brand/game/logo.png');
    expect(root.querySelector('[role="dialog"]').getAttribute('aria-labelledby')).toBe('howto-title');
    expect([...root.querySelectorAll('.howto__card')].map((card) => card.dataset.card)).toEqual(['mission', 'steer', 'win']);
    expect(texts('.howto__card-title')).toEqual(['Steer the sub', 'How you win']);
    expect([...root.querySelectorAll('.howto__art img')].map((img) => img.getAttribute('src'))).toEqual(['/art-mission.jpg', '/art-win.jpg']);
    expect([...root.querySelectorAll('.howto__art img')].every((img) => img.getAttribute('alt') === '')).toBe(true);
    expect(root.querySelector('[aria-current], .howto__badge, [data-id="next"]')).toBeNull();
  });

  it('fills the mission card with the pill from config.scoring and three chips without points', () => {
    show('first-dive');
    expect(root.querySelector('.howto__mission-title').textContent).toBe('Find the videos. Watch them all.');
    expect(root.querySelector('.howto__pill').textContent).toBe('+1,000 each');
    expect(root.querySelector('.howto__mission-text').textContent).toBe(HOW_TO_PLAY.mission.text);
    expect(root.querySelector('.howto__extras-label').textContent).toBe('Extra points:');
    expect(texts('.howto__chip-name')).toEqual(['Rings', 'Bugs', 'Challenges']);
    expect([...root.querySelectorAll('.howto__chip')].every((chip) => chip.querySelector('svg'))).toBe(true);
    expect(root.querySelector('.howto__chip--quiz')).not.toBeNull();
    root.innerHTML = '';
    show('first-dive', { config: { ...CONFIG, scoring: { ...CONFIG.scoring, video: 500 } } });
    expect(root.querySelector('.howto__pill').textContent).toBe('+500 each');
  });

  it('never mentions Golden Eggs or the rank rules', () => {
    show('first-dive');
    const words = root.querySelector('.howto').textContent;
    expect(words).not.toMatch(/egg/i);
    expect(words).not.toMatch(/average/i);
    expect(words).not.toMatch(/\+25|\+50|\+100|\+250/);
  });

  it('fills Steer the sub from CONTROLS_KEYS in two-column order, without the hint row', () => {
    show('first-dive');
    const rows = [...root.querySelectorAll('[data-card="steer"] .howto__row')];
    expect(rows.map((row) => row.dataset.row)).toEqual(['move', 'turn', 'climb', 'fire', 'look', 'pause']);
    expect(rows.map((row) => row.querySelector('.howto__label').textContent)).toEqual(
      HOW_TO_PLAY.controls.map((id) => CONTROLS_KEYS.find((group) => group.id === id).howToLabel),
    );
    expect(texts('[data-row="turn"] .howto__cap')).toEqual(['←', '→']);
    expect(texts('[data-row="look"] .howto__cap')).toEqual(['Drag']);
    expect(texts('[data-row="fire"] .howto__cap')).toEqual(['Space']);
  });

  it('fills How you win with three lines, each with its icon', () => {
    show('first-dive');
    expect(texts('.howto__win-head')).toEqual(['Watch all 5 videos', 'Grab extra points', 'Bring your team']);
    expect([...root.querySelectorAll('.howto__win')].map((row) => row.dataset.row)).toEqual(['videos', 'extras', 'team']);
    expect([...root.querySelectorAll('.howto__win-icon')].every((tile) => tile.querySelector('svg'))).toBe(true);
  });

  it('shows the player line with the team tile for a player in a team, nothing for a practice dive', () => {
    show('first-dive');
    const line = root.querySelector('.howto__player');
    expect(line.querySelector('.team-tile').style.width).toBe('32px');
    expect(line.querySelector('.howto__diving-line').textContent).toBe('Diving as Ana Silva for Los Gauchos');
    expect(line.querySelector('.howto__diving-sub').textContent).toBe(' · DM Argentina');
    root.innerHTML = '';
    show('first-dive', { team: { ...TEAM, nickname: null } });
    expect(root.querySelector('.howto__diving-line').textContent).toBe('Diving as Ana Silva for DM Argentina');
    expect(root.querySelector('.howto__diving-sub')).toBeNull();
    root.innerHTML = '';
    show('menu-in', { player: null, team: null });
    expect(root.querySelector('.howto__player').childNodes).toHaveLength(0);
  });

  it('logged in (first dive and from the menu): Back, then Dive in, focused', async () => {
    for (const state of ['first-dive', 'menu-in']) {
      const choice = show(state);
      expect(ids()).toEqual(['close', 'dive']);
      expect(texts('.howto__actions button')).toEqual(['Back', 'Dive in']);
      expect(button('dive').className).toContain('howto__button--primary');
      expect(button('close').className).toContain('howto__button--secondary');
      expect(document.activeElement).toBe(button('dive'));
      button('dive').click();
      await expect(choice).resolves.toBe('dive');
      expect(root.querySelector('.howto')).toBeNull();
    }
    const back = show('first-dive');
    button('close').click();
    await expect(back).resolves.toBe('close');
  });

  it('logged out: the account line, then Back and Log in, focused', async () => {
    const choice = show('menu-out', { player: null, team: null });
    expect(root.querySelector('.howto__player').textContent).toBe(HOW_TO_PLAY.needAccount);
    expect(ids()).toEqual(['close', 'login']);
    expect(texts('.howto__actions button')).toEqual(['Back', 'Log in']);
    expect(document.activeElement).toBe(button('login'));
    button('login').click();
    await expect(choice).resolves.toBe('login');
  });

  it('Escape resolves close in every state, removes the screen and does not reach window', async () => {
    const seenByWindow = vi.fn();
    window.addEventListener('keydown', seenByWindow);
    for (const state of ['first-dive', 'menu-in', 'menu-out']) {
      const choice = show(state);
      press('Escape');
      await expect(choice).resolves.toBe('close');
      expect(root.querySelector('.howto')).toBeNull();
    }
    expect(seenByWindow).not.toHaveBeenCalled();
    window.removeEventListener('keydown', seenByWindow);
  });

  it('first-run: Back and Start my first dive, focused, with 4 of 4', async () => {
    const choice = show('first-run', { progress: { step: 4, total: 4, done: [] } });
    expect(ids()).toEqual(['close', 'dive']);
    expect(texts('.howto__actions button')).toEqual(['Back', 'Start my first dive']);
    expect(button('dive').className).toContain('howto__button--primary');
    expect(document.activeElement).toBe(button('dive'));
    expect(root.querySelector('.howto__closed')).toBeNull();
    // The player line names the team just joined.
    expect(root.querySelector('.howto__diving-line').textContent).toBe('Diving as Ana Silva for Los Gauchos');
    const progress = root.querySelector('.howto .first-run__progress');
    expect(progress.querySelector('.first-run__count').textContent).toBe('4 of 4');
    expect(progress.getAttribute('aria-label')).toBe('Step 4 of 4');
    const dots = [...progress.querySelectorAll('.first-run__dot')];
    expect(dots.map((dot) => dot.className)).toEqual([
      'first-run__dot is-done',
      'first-run__dot is-done',
      'first-run__dot is-done',
      'first-run__dot is-current',
    ]);
    button('dive').click();
    await expect(choice).resolves.toBe('dive');
    expect(root.querySelector('.howto')).toBeNull();
    const back = show('first-run', { progress: { step: 4, total: 4, done: [] } });
    button('close').click();
    await expect(back).resolves.toBe('close');
  });

  it('first-run with a skipped step draws step 3 done', () => {
    show('first-run', { progress: { step: 4, total: 4, done: [3] } });
    const dots = [...root.querySelectorAll('.first-run__progress .first-run__dot')];
    expect(dots[2].classList.contains('is-done')).toBe(true);
    expect(dots[3].classList.contains('is-current')).toBe(true);
    expect(root.querySelector('.first-run__count').textContent).toBe('4 of 4');
  });

  it('the other states draw no progress line', () => {
    for (const state of ['first-dive', 'menu-in']) {
      show(state);
      expect(root.querySelector('.first-run__progress')).toBeNull();
      root.innerHTML = '';
    }
  });

  it('first-run with the window closed: the line, then Back and Go to the menu, focused, resolving menu', async () => {
    const line = 'Deep Harvest opens on Monday 7 December.';
    const choice = show('first-run', { progress: { step: 4, total: 4, done: [] }, closedLine: line });
    const closed = root.querySelector('.howto__closed');
    expect(closed.textContent).toBe(line);
    expect(ids()).toEqual(['close', 'menu']);
    expect(texts('.howto__actions button')).toEqual(['Back', 'Go to the menu']);
    // The line sits above the actions, before them in the reading order.
    expect(closed.compareDocumentPosition(button('close')) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy();
    expect(button('menu').className).toContain('howto__button--primary');
    expect(document.activeElement).toBe(button('menu'));
    expect(root.querySelector('[data-id="dive"]')).toBeNull();
    button('menu').click();
    await expect(choice).resolves.toBe('menu');
  });

  it('first-run Escape resolves close and does not reach window', async () => {
    const seenByWindow = vi.fn();
    window.addEventListener('keydown', seenByWindow);
    const choice = show('first-run', { progress: { step: 4, total: 4, done: [] } });
    press('Escape');
    await expect(choice).resolves.toBe('close');
    expect(root.querySelector('.howto')).toBeNull();
    expect(seenByWindow).not.toHaveBeenCalled();
    window.removeEventListener('keydown', seenByWindow);
  });

  it('leaves the arrow keys alone (no steps to move between)', () => {
    show('first-dive');
    const event = new KeyboardEvent('keydown', { code: 'ArrowRight', bubbles: true, cancelable: true });
    document.dispatchEvent(event);
    expect(event.defaultPrevented).toBe(false);
    expect(root.querySelector('.howto')).not.toBeNull();
  });
});
