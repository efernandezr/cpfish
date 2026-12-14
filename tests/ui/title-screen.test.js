// @vitest-environment jsdom
import { describe, it, expect, beforeEach, afterEach, vi } from 'vitest';
import { config } from '../../shared/config.js';
import { showTitleScreen } from '../../src/ui/title-screen.js';
import { TITLE_COPY, BRIDGE, TITLE_BOARD_COPY, opensOnLine, closedOnLine, SHARE_COPY } from '../../src/ui/copy.js';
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

const key = (type, code) => document.dispatchEvent(new KeyboardEvent(type, { code, cancelable: true }));
const press = (code) => {
  key('keydown', code);
  key('keyup', code);
};
const current = () => root.querySelector('.title-screen__item.is-current')?.dataset.id;
const bridge = () => root.querySelector('.bridge');
const bridgeText = (selector) => bridge().querySelector(selector)?.textContent;
const item = (id) => root.querySelector(`.title-screen__item[data-id="${id}"]`);
const flush = () => new Promise((resolve) => setTimeout(resolve, 0));
const GAUCHOS = { id: 't1', name: 'DM Argentina', nickname: 'Los Gauchos', icon: 'compass', color: '#eb8200', rank: 4, total: 25600, behind: { team: { name: 'Drupal', nickname: null }, points: 180 } };
const OPEN = { opensAt: null, closesAt: null, maxTeamMembers: 20 };
const ME = { player: { id: 'p1', name: 'Ana Silva', role: 'player' }, team: GAUCHOS, settings: OPEN };
const NOW = () => new Date('2026-12-01T12:00:00Z');

function open(options = {}) {
  let settled = null;
  const promise = showTitleScreen(root, { artUrl: '/brand/game/logo.png', logoUrl: '/brand/gdm-logo.png', config, ...options }).then((choice) => {
    settled = choice;
    return choice;
  });
  return { promise, settled: () => settled };
}

describe('showTitleScreen', () => {
  it('shows the Deep Harvest logo as the heading, no pitch, and the menu bar (Plan 4i)', () => {
    open();
    const heading = root.querySelector('h1.title-screen__name');
    const art = heading.querySelector('img.title-screen__art');
    expect(art.getAttribute('src')).toBe('/brand/game/logo.png');
    expect(art.getAttribute('alt')).toBe(TITLE_COPY.logoAlt);
    expect(TITLE_COPY.logoAlt).toContain(TITLE_COPY.name);
    expect(TITLE_COPY.logoAlt).toContain(TITLE_COPY.tagline);
    // The dialog is named by the heading, the heading by the image's alt; no separate tagline.
    expect(root.querySelector('.title-screen').getAttribute('aria-labelledby')).toBe(heading.id);
    expect(root.querySelector('.title-screen__tagline')).toBeNull();
    expect(root.querySelector('.title-screen__pitch')).toBeNull();
    const labels = [...root.querySelectorAll('.title-screen__label')].map((label) => label.textContent);
    expect(labels).toEqual([TITLE_COPY.start, TITLE_COPY.howTo, TITLE_COPY.leaderboard, TITLE_COPY.share]);
    expect(TITLE_COPY.start).toBe('START DIVE');
    expect(root.querySelector('[role="menu"]').getAttribute('aria-label')).toBe(TITLE_COPY.menuLabel);
    // START DIVE is the primary item and carries the cursor glyph; the others have none. Share
    // reads "Share" with the link icon and keeps its full action as its accessible name.
    expect(item('start').classList.contains('is-start')).toBe(true);
    expect(item('start').querySelector('.title-screen__cursor').textContent).toBe(TITLE_COPY.menuCursor);
    expect(root.querySelectorAll('.title-screen__cursor')).toHaveLength(1);
    expect(item('share').getAttribute('aria-label')).toBe(TITLE_COPY.shareLabel);
    expect(item('share').querySelector('svg')).not.toBeNull();
  });

  it('stacks the status line, the console, the menu bar and the footer bottom left, the menu first in the document', () => {
    open({ notice: 'A dive from an earlier visit reached the board.' });
    const stack = root.querySelector('.title-screen__stack');
    expect([...stack.children].map((child) => child.className.split(' ')[0])).toEqual([
      'title-screen__notice',
      'title-screen__menu',
      'title-screen__bridge',
      'title-screen__footer',
    ]);
    expect(root.querySelector('h1.title-screen__name').closest('.title-screen__stack')).toBeNull();
  });

  it('shows Leaderboard as a live item, no longer coming soon (Plan 3)', () => {
    open();
    expect(item('leaderboard').hasAttribute('aria-disabled')).toBe(false);
    expect(item('leaderboard').classList.contains('is-disabled')).toBe(false);
    expect(item('leaderboard').textContent).not.toContain(TITLE_COPY.comingSoon);
  });

  it('shows the GDM logo in the footer', () => {
    open();
    const logo = root.querySelector('.title-screen__footer img');
    expect(logo.getAttribute('src')).toBe('/brand/gdm-logo.png');
    expect(logo.getAttribute('alt')).toBe(TITLE_COPY.gdmLogoAlt);
  });

  it('starts on Start and points the menu at the current item for screen readers', () => {
    open();
    expect(current()).toBe('start');
    expect(root.querySelector('[role="menu"]').getAttribute('aria-activedescendant')).toBe(item('start').id);
  });

  it('moves the cursor along the bar with right and left (and D, A), and still with down, up, S and W', () => {
    open();
    press('ArrowRight');
    expect(current()).toBe('howto');
    press('KeyD');
    expect(current()).toBe('leaderboard');
    press('KeyS');
    expect(current()).toBe('share');
    press('ArrowDown');
    expect(current()).toBe('start');
    press('ArrowLeft');
    expect(current()).toBe('share');
    press('KeyA');
    expect(current()).toBe('leaderboard');
    press('KeyW');
    expect(current()).toBe('howto');
    press('ArrowUp');
    expect(current()).toBe('start');
  });

  it('selects on key release, so the card that opens next never receives the same key', async () => {
    const shown = open();
    press('ArrowDown');
    key('keydown', 'Space');
    await flush();
    expect(shown.settled()).toBeNull();
    key('keyup', 'Space');
    await expect(shown.promise).resolves.toBe('howto');
    expect(root.querySelector('.title-screen')).toBeNull();
  });

  it('ignores a key release without its press (Enter carried over from the End card)', async () => {
    const shown = open();
    key('keyup', 'Enter');
    await flush();
    expect(shown.settled()).toBeNull();
  });

  it('follows the mouse over the items', () => {
    open();
    item('howto').dispatchEvent(new MouseEvent('pointerover', { bubbles: true }));
    expect(current()).toBe('howto');
    item('leaderboard').dispatchEvent(new MouseEvent('pointerover', { bubbles: true }));
    expect(current()).toBe('leaderboard');
  });

  it('resolves with a clicked item, Leaderboard included', async () => {
    const shown = open();
    item('leaderboard').click();
    await expect(shown.promise).resolves.toBe('leaderboard');
  });

  it('holds the cursor still under reduced motion', () => {
    open({ reducedMotion: true });
    expect(root.querySelector('.title-screen').classList.contains('is-still')).toBe(true);
  });

  it('shows the Syngenta endorsing mark in the footer when endorseUrl is given, before the GDM logo', () => {
    open({ endorseUrl: '/brand/syngenta-logo-white.png' });
    const images = root.querySelectorAll('.title-screen__footer img');
    expect(images).toHaveLength(2);
    const endorse = root.querySelector('.title-screen__endorse');
    expect(endorse.tagName).toBe('IMG');
    expect(endorse.getAttribute('src')).toBe('/brand/syngenta-logo-white.png');
    expect(endorse.getAttribute('alt')).toBe(TITLE_COPY.syngentaLogoAlt);
    expect(images[0]).toBe(endorse);
    expect(images[1].getAttribute('alt')).toBe(TITLE_COPY.gdmLogoAlt);
  });

  it('keeps the empty endorse slot first when endorseUrl is not given', () => {
    open();
    const endorse = root.querySelector('.title-screen__endorse');
    expect(endorse.tagName).toBe('SPAN');
    expect(endorse.getAttribute('aria-hidden')).toBe('true');
    expect(root.querySelectorAll('.title-screen__footer img')).toHaveLength(1);
    expect(root.querySelector('.title-screen__footer').firstElementChild).toBe(endorse);
  });

  it('shows the guest console without an account, under the menu, and resolves its Log in (Plan 4f)', async () => {
    const first = open();
    const panel = bridge();
    expect(panel.classList.contains('bridge--guest')).toBe(true);
    expect(bridgeText('.bridge__status-word')).toBe(BRIDGE.status.guest);
    expect(bridgeText('.bridge__guest-text')).toBe(BRIDGE.guest.text);
    // The console comes after the menu in the document, so Tab reaches its buttons after the menu;
    // the menu's arrow keys never enter it.
    const menu = root.querySelector('[role="menu"]');
    expect(menu.compareDocumentPosition(panel) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy();
    expect(panel.closest('.title-screen__stack')).not.toBeNull();
    panel.querySelector('[data-action="login"]').click();
    await expect(first.promise).resolves.toBe('login');
  });

  it('resolves register from the guest console', async () => {
    const { promise } = open({ account: { mode: 'out', me: { player: null, team: null, settings: OPEN } } });
    bridge().querySelector('[data-action="register"]').click();
    await expect(promise).resolves.toBe('register');
  });

  it('shows the logged-in player as captain with the team and rank, and resolves log-out from "Not you? Log out"', async () => {
    const { promise } = open({ account: { mode: 'in', me: ME } });
    expect(bridge().classList.contains('bridge--guest')).toBe(false);
    expect(bridgeText('.bridge__status-word')).toBe(BRIDGE.status.online);
    expect(bridgeText('.bridge__name')).toBe('CAPT. ANA SILVA');
    expect(bridgeText('.bridge__team')).toBe('LOS GAUCHOS · RANK 4');
    expect(bridgeText('.bridge__detail')).toBe('TOTAL 25,600 · 180 TO DRUPAL');
    expect(bridge().querySelector('.bridge__portrait').style.background).toBe('rgb(235, 130, 0)');
    const button = bridge().querySelector('[data-action="log-out"]');
    expect(button.textContent).toBe(BRIDGE.logOut);
    button.click();
    await expect(promise).resolves.toBe('log-out');
    expect(root.querySelector('.title-screen')).toBeNull();
  });

  it('lets Enter on a console button click it without the menu choosing too', async () => {
    const { settled } = open({ account: { mode: 'in', me: ME } });
    const button = bridge().querySelector('[data-action="log-out"]');
    button.dispatchEvent(new KeyboardEvent('keydown', { code: 'Enter', bubbles: true, cancelable: true }));
    button.dispatchEvent(new KeyboardEvent('keyup', { code: 'Enter', bubbles: true, cancelable: true }));
    await flush();
    expect(settled()).toBeNull();
  });

  it('shows a notice line over the menu only when given one', () => {
    const account = { mode: 'in', me: ME };
    open({ account });
    expect(root.querySelector('.title-screen__notice').hidden).toBe(true);
    root.querySelector('.title-screen').remove();
    open({ account, notice: 'Your last dive reached the board: rank 3, best score 6,450.' });
    const notice = root.querySelector('.title-screen__notice');
    expect(notice.hidden).toBe(false);
    expect(notice.getAttribute('role')).toBe('status');
    expect(notice.textContent).toBe('Your last dive reached the board: rank 3, best score 6,450.');
  });

  it('shows a notice that arrives after the title opened (partial dives)', async () => {
    let arrive;
    open({ account: { mode: 'in', me: ME }, noticeReady: new Promise((resolve) => { arrive = resolve; }) });
    const notice = root.querySelector('.title-screen__notice');
    expect(notice.hidden).toBe(true);
    arrive('Your last dive reached the board: rank 4, best score 2,350.');
    await Promise.resolve();
    await Promise.resolve();
    expect(notice.hidden).toBe(false);
    expect(notice.textContent).toBe('Your last dive reached the board: rank 4, best score 2,350.');
  });

  it('keeps the line when the late notice is empty (partial dives)', async () => {
    open({ account: { mode: 'in', me: ME }, notice: 'Earlier.', noticeReady: Promise.resolve(null) });
    await Promise.resolve();
    expect(root.querySelector('.title-screen__notice').textContent).toBe('Earlier.');
  });

  it('shows no share hint, no pitch and no separate player or team line any more (Plans 4f, 4i)', () => {
    open({ account: { mode: 'out', me: { player: null, team: null, settings: OPEN } } });
    expect(root.querySelector('.title-screen__hint')).toBeNull();
    expect(root.querySelector('.title-screen__pitch')).toBeNull();
    expect(root.querySelector('.title-screen__player')).toBeNull();
    expect(root.querySelector('.title-screen__team')).toBeNull();
  });

  it('copies the game link from Share and turns the Share item into Link copied, staying on the title', async () => {
    const copy = vi.fn(async () => true);
    const { settled } = open({ copy, origin: 'https://test.example' });
    item('share').click();
    await flush();
    expect(copy).toHaveBeenCalledWith('https://test.example', expect.anything());
    const flash = item('share').querySelector('.copied-flash');
    expect(flash.textContent).toBe(SHARE_COPY.linkCopied);
    expect(flash.getAttribute('role')).toBe('status');
    expect(item('share').classList.contains('is-copied')).toBe(true);
    expect(item('share').querySelector('.copied-flash__detail').textContent).toBe('test.example');
    expect(settled()).toBeNull();
    expect(root.querySelector('.title-screen')).not.toBeNull();
    expect(item('share').querySelector('svg')).not.toBeNull();
  });

  it('says the game opens on a day, greys Start with a tag and starts on How to play', () => {
    const settings = { ...OPEN, opensAt: '2026-12-07T09:00:00.000Z' };
    open({ account: { mode: 'in', me: { ...ME, settings } }, now: NOW });
    expect(root.querySelector('.title-screen__notice').textContent).toBe(opensOnLine(settings.opensAt));
    expect(item('start').classList.contains('is-disabled')).toBe(true);
    expect(item('start').querySelector('.title-screen__label').textContent).toBe(TITLE_COPY.startClosed);
    expect(item('start').querySelector('.title-screen__soon').textContent).toBe('OPENS 7 DEC');
    expect(current()).toBe('howto');
    expect(bridgeText('.bridge__status-word')).toBe(BRIDGE.status.standby);
    expect(bridgeText('.bridge__detail')).toBe('TANK OPENS 7 DECEMBER');
  });

  it('says the game closed, and lets an admin dive anyway', () => {
    const settings = { ...OPEN, closesAt: '2026-11-30T18:00:00.000Z' };
    open({ account: { mode: 'in', me: { ...ME, settings } }, now: NOW });
    expect(root.querySelector('.title-screen__notice').textContent).toBe(closedOnLine(settings.closesAt));
    root.querySelector('.title-screen').remove();
    open({ account: { mode: 'in', me: { ...ME, settings, player: { ...ME.player, role: 'admin' } } }, now: NOW });
    expect(item('start').classList.contains('is-disabled')).toBe(false);
  });

  it('says the scoreboard is offline and shows the cached captain with the OFFLINE status', () => {
    open({ account: { mode: 'offline', me: ME } });
    expect(root.querySelector('.title-screen__notice').textContent).toBe(TITLE_COPY.offline);
    expect(bridgeText('.bridge__status-word')).toBe(BRIDGE.status.offline);
    expect(bridgeText('.bridge__name')).toBe('CAPT. ANA SILVA');
    expect(bridgeText('.bridge__detail')).toBe(BRIDGE.offline);
  });

  it('shows the fresh account when it arrives, without waiting to open', async () => {
    let arrive;
    const accountReady = new Promise((resolve) => (arrive = resolve));
    open({ account: { mode: 'offline', me: null }, accountReady });
    expect(bridge().classList.contains('bridge--guest')).toBe(true);
    arrive({ mode: 'in', me: ME });
    await flush();
    expect(bridgeText('.bridge__name')).toBe('CAPT. ANA SILVA');
    expect(root.querySelector('.title-screen__notice').hidden).toBe(true);
  });

  it('docks the leaderboard panel from 1200 px wide and opens the full board from it', async () => {
    window.innerWidth = 1440;
    const load = vi.fn(async (view) => ({ status: 200, body: view === 'teams' ? { rows: [] } : { rows: [], you: null, finishedDives: 0 } }));
    const { promise } = open({ board: { load } });
    expect(load.mock.calls.map(([view]) => view)).toEqual(['teams', 'players']);
    const panel = root.querySelector('.title-board');
    expect(panel.hidden).toBe(false);
    window.innerWidth = 1100;
    window.dispatchEvent(new Event('resize'));
    expect(panel.hidden).toBe(true);
    panel.querySelector('.title-board__full').click();
    await expect(promise).resolves.toBe('leaderboard');
  });

  it("shows the season's greeting above the Bridge console, and nothing without one", () => {
    open({ greeting: "Season's Greetings from GDM" });
    const greeting = root.querySelector('.title-screen__greeting');
    expect(greeting.textContent).toBe("Season's Greetings from GDM");
    const stack = root.querySelector('.title-screen__stack');
    expect(stack.contains(greeting)).toBe(true);
    root.querySelector('.title-screen').remove();
    open({ greeting: null });
    expect(root.querySelector('.title-screen__greeting')).toBeNull();
    root.querySelector('.title-screen').remove();
    open();
    expect(root.querySelector('.title-screen__greeting')).toBeNull();
  });

  it('shows the language pill when given one and passes the pick on', () => {
    const onPick = vi.fn();
    open({ language: { current: 'en', onPick } });
    const pill = root.querySelector('.corner > .language');
    expect(pill.querySelector('.language__button').textContent).toBe('English');
    pill.querySelector('.language__button').click();
    pill.querySelector('[data-code="pt-BR"]').click();
    expect(onPick).toHaveBeenCalledWith('pt-BR');
  });

  it('takes the pill away with the title and leaves the sound pill alone', async () => {
    const wrap = document.createElement('div');
    wrap.className = 'sound';
    const run = open({ language: { current: 'en', onPick: vi.fn() } });
    root.querySelector('.corner').append(wrap);
    expect([...root.querySelector('.corner').children]).toEqual([root.querySelector('.language'), wrap]);
    item('start').click();
    await run.promise;
    expect(root.querySelector('.language')).toBeNull();
    expect(root.querySelector('.corner > .sound')).toBe(wrap);
  });

  it('shows no pill without the option', () => {
    open();
    expect(root.querySelector('.language')).toBeNull();
  });

  it('a language change redraws the words in place and keeps the cursor, the board rows and the focus on the pill', async () => {
    const es = DICTIONARIES.es;
    const load = vi.fn(async (view) => ({ status: 200, body: view === 'teams' ? { rows: [{ ...GAUCHOS, rank: 1 }] } : { rows: [{ rank: 1, name: 'Ana Silva', team: GAUCHOS, bestScore: 6450 }], finishedDives: 3, you: null } }));
    const run = open({
      account: { mode: 'in', me: ME },
      now: NOW,
      notice: () => (TITLE_COPY.start === es['title.start'] ? 'aviso' : 'notice'),
      greeting: () => TITLE_COPY.menuLabel,
      board: { load },
      language: { current: 'en', onPick: (code) => setLanguage(code) },
    });
    await flush();
    press('ArrowRight');
    expect(current()).toBe('howto');
    expect(root.querySelector('.title-screen__notice').textContent).toBe('notice');
    const pill = root.querySelector('.corner > .language');
    pill.querySelector('.language__button').click();
    pill.querySelector('[data-code="es"]').click();
    const labels = [...root.querySelectorAll('.title-screen__label')].map((label) => label.textContent);
    expect(labels).toEqual([es['title.start'], es['title.howTo'], es['title.leaderboard'], es['title.share']]);
    expect(current()).toBe('howto');
    expect(root.querySelector('[role="menu"]').getAttribute('aria-label')).toBe(es['title.menuLabel']);
    expect(root.querySelector('.title-screen__notice').textContent).toBe('aviso');
    expect(root.querySelector('.title-screen__greeting').textContent).toBe(es['title.menuLabel']);
    expect(bridgeText('.bridge__label')).toBe(es['bridge.label']);
    expect(bridgeText('.bridge__status-word')).toBe(BRIDGE.status.online);
    expect(root.querySelector('.title-board h2').textContent).toBe(TITLE_BOARD_COPY.title);
    expect(TITLE_BOARD_COPY.title).toBe(es['titleBoard.title']);
    // The rows already loaded, drawn again with Spanish numbers.
    expect(root.querySelector('.title-board').textContent).toContain('25.600');
    expect(root.querySelector('.title-board').textContent).toContain('6.450');
    expect(load).toHaveBeenCalledTimes(2);
    expect(pill.querySelector('.language__button').textContent).toBe('Español');
    expect(document.activeElement).toBe(pill.querySelector('.language__button'));
    expect(run.settled()).toBeNull();
  });

  it('stops listening once it closes', async () => {
    const greeting = vi.fn(() => 'Hi');
    const run = open({ greeting, language: { current: 'en', onPick: vi.fn() } });
    expect(greeting).toHaveBeenCalledTimes(1);
    item('start').click();
    await run.promise;
    setLanguage('es');
    expect(greeting).toHaveBeenCalledTimes(1);
  });
});
