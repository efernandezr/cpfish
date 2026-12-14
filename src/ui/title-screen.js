import { createTitleMenu, pointAt, selectedItem, titleMenuKey, titleItems } from '../game/title-menu.js';
import { titleView } from '../game/title-state.js';
import { bridgeView } from '../game/bridge-state.js';
import { SHARE_COPY, TITLE_COPY, opensOnLine, closedOnLine, windowTag, windowBarTag } from './copy.js';
import { createTitleBoard } from './title-board.js';
import { createBridgeConsole } from './bridge-console.js';
import { copyText, flashCopied, LINK_ICON } from './share.js';
import { createLanguagePill } from './language-pill.js';
import { ensureCorner } from './corner.js';
import { onLanguageChange } from './lang/index.js';

// Read when the menu is drawn, so a language change finds the new words.
const labels = () => ({ start: TITLE_COPY.start, howto: TITLE_COPY.howTo, leaderboard: TITLE_COPY.leaderboard, share: TITLE_COPY.share });
// A line given as a string, or as a function that words it in the language in force.
const lineOf = (value) => (typeof value === 'function' ? value() : value);

// The title screen over the live tank (demo design section 4, Plan 4 spec 4.9, the layout of
// Plan 4i). Resolves with the chosen item id ('start',
// 'howto' or 'leaderboard'; 'log-out', 'login' or 'register' from the Bridge console's buttons)
// and removes itself. Share copies the page's own address (origin); the Share item itself turns
// green and reads Link copied, with the address in a tag above it; the title stays.
// The logo (artUrl, the game's name as an image inside the h1) sits top left. The bottom-left
// stack holds the status line, the Bridge console, the menu bar and the footer marks: the menu
// comes before the console in the document so Tab reaches the console's buttons after it, and the
// styles order the stack (status, console, bar, footer).
// The bar runs left to right: right, left (or D, A; down, up and S, W as before) move the cursor,
// Enter or Space selects on release, so the card that opens next never receives the same key; the
// mouse hovers and clicks. The menu is one focusable element with aria-activedescendant, so no
// button ever gets a native keyboard click. START DIVE carries the cursor glyph as part of its
// label; outside the open window it reads START with the window's tag and is disabled.
// account: { mode, me } as game.js keeps it, shown at once; accountReady: a promise of the fresh
// one (the `me` call), shown when it arrives (no screen waits on the server). From it
// (src/game/title-state.js): the status line (offline, opens on, closed on; or the notice of a
// dive from an earlier visit), Start greyed outside the window, and the docked board's footer;
// and (src/game/bridge-state.js, Plan 4f) the Bridge console: the player as captain with the team
// and its rank, or the guest prompt with Log in and Register. The console is outside the menu's
// arrow-key loop. board: { load } for the docked leaderboard (src/ui/title-board.js), shown from
// config.teams.titlePanel.minWidthPx of window width; its Full leaderboard resolves 'leaderboard'.
// greeting: the season's line above the console (string), or null for none. copy: the clipboard helper (a fake in tests).
// noticeReady (partial dives, 2026-12-11): a promise of a notice that arrives after the title opened
// (the answer to the finish of a dive just left), shown when it resolves to a line; null keeps the
// line as it is.
// language: { current, onPick } for the language pill at the top right beside the sound pill, or
// null for none (no pill in the first run); the pill goes with the title.
// A language change while the title is open (Task 11b) redraws every word in place: the menu with
// its cursor kept, the status line, the greeting, the console, the docked board from the rows it
// has (no new request) and the pill, which keeps the focus. notice, greeting and the line
// noticeReady resolves to may be functions that word the line, so they follow the change too.
export function showTitleScreen(
  root,
  { artUrl, logoUrl, endorseUrl, reducedMotion = false, notice = null, account = { mode: 'offline', me: null }, greeting = null, accountReady = null, noticeReady = null, board = null, language = null, config, now = () => new Date(), copy = copyText, doc = document, origin = doc.defaultView?.location?.origin ?? window.location.origin } = {},
) {
  return new Promise((resolve) => {
    let current = account;
    let view = titleView(current, now());
    let menu = createTitleMenu(titleItems({ startEnabled: view.startEnabled }));
    let pendingSelect = null;
    let done = false;

    const screen = doc.createElement('div');
    screen.className = 'title-screen';
    screen.setAttribute('role', 'dialog');
    screen.setAttribute('aria-modal', 'true');
    screen.setAttribute('aria-labelledby', 'title-screen-name');
    if (reducedMotion) screen.classList.add('is-still');
    screen.innerHTML = `
      <div class="title-screen__shade"></div>
      <h1 class="title-screen__name" id="title-screen-name"><img class="title-screen__art" /></h1>
      <div class="title-screen__stack">
        <p class="title-screen__notice" role="status" hidden></p>
        <p class="title-screen__greeting" hidden></p>
        <div class="title-screen__menu" role="menu" tabindex="0"></div>
        <div class="title-screen__bridge"></div>
        <footer class="title-screen__footer">
          <span class="title-screen__endorse" aria-hidden="true"></span>
          <img class="title-screen__logo" />
        </footer>
      </div>`;
    const greetingLine = screen.querySelector('.title-screen__greeting');
    if (greeting) greetingLine.hidden = false;
    else greetingLine.remove();
    const art = screen.querySelector('.title-screen__art');
    art.setAttribute('src', artUrl);
    const logo = screen.querySelector('.title-screen__logo');
    logo.setAttribute('src', logoUrl);

    if (endorseUrl) {
      const endorse = doc.createElement('img');
      endorse.className = 'title-screen__endorse';
      endorse.setAttribute('src', endorseUrl);
      endorse.setAttribute('alt', TITLE_COPY.syngentaLogoAlt);
      screen.querySelector('.title-screen__endorse').replaceWith(endorse);
    }

    // The Bridge console (Plan 4f): its buttons end the title with their action.
    const bridge = createBridgeConsole(screen.querySelector('.title-screen__bridge'), { variant: 'title', onAction: finish, doc });

    const list = screen.querySelector('.title-screen__menu');

    // The pill joins the top right row before the sound pill and leaves with the title.
    const languagePill = language ? createLanguagePill(ensureCorner(root, doc), { current: language.current, languages: config.languages.supported, onPick: language.onPick, doc }) : null;
    if (languagePill) languagePill.element.parentNode.prepend(languagePill.element);

    const panel = board
      ? createTitleBoard({
          load: board.load,
          shown: config.teams.titlePanel,
          tileInk: config.teams.tileInk,
          onFull: () => finish('leaderboard'),
          doc,
        })
      : null;
    if (panel) screen.append(panel.element);
    const win = doc.defaultView;
    function fitPanel() {
      if (panel) panel.element.hidden = (win?.innerWidth ?? 0) < config.teams.titlePanel.minWidthPx;
    }

    function buildMenu() {
      list.replaceChildren();
      for (const item of menu.items) {
        const row = doc.createElement('div');
        row.className = 'title-screen__item';
        row.id = `title-item-${item.id}`;
        row.dataset.id = item.id;
        row.setAttribute('role', 'menuitem');
        const label = doc.createElement('span');
        label.className = 'title-screen__label';
        label.textContent = labels()[item.id];
        if (item.id === 'start') {
          row.classList.add('is-start');
          const cursor = doc.createElement('span');
          cursor.className = 'title-screen__cursor';
          cursor.setAttribute('aria-hidden', 'true');
          cursor.textContent = TITLE_COPY.menuCursor;
          row.append(cursor);
        }
        if (item.id === 'share') {
          row.classList.add('is-share');
          row.setAttribute('aria-label', TITLE_COPY.shareLabel);
          label.insertAdjacentHTML('beforeend', LINK_ICON);
        }
        row.append(label);
        if (!item.enabled) {
          row.classList.add('is-disabled');
          row.setAttribute('aria-disabled', 'true');
          label.textContent = TITLE_COPY.startClosed;
          const tag = doc.createElement('span');
          tag.className = 'title-screen__soon';
          tag.textContent = view.windowDate ? windowBarTag(view.window, view.windowDate) : TITLE_COPY.comingSoon;
          row.append(tag);
        }
        list.append(row);
      }
    }

    function render() {
      const id = selectedItem(menu);
      for (const row of list.children) row.classList.toggle('is-current', row.dataset.id === id);
      list.setAttribute('aria-activedescendant', `title-item-${id}`);
    }

    // Everything the account decides; called again when the fresh account arrives.
    function apply() {
      const statusLine = screen.querySelector('.title-screen__notice');
      const statusText =
        view.status === 'offline' ? TITLE_COPY.offline : view.status === 'before' ? opensOnLine(view.windowDate) : view.status === 'after' ? closedOnLine(view.windowDate) : lineOf(notice);
      statusLine.textContent = statusText ?? '';
      statusLine.hidden = !statusText;

      bridge.setView(bridgeView(current, now()));
      panel?.setAccount({ you: view.you, teamId: view.teamId, tag: view.window === 'open' ? null : windowTag(view.window, view.windowDate) });

      const startEnabled = menu.items[0].enabled;
      if (startEnabled !== view.startEnabled) {
        const keep = selectedItem(menu);
        menu = createTitleMenu(titleItems({ startEnabled: view.startEnabled }));
        menu = pointAt(menu, keep);
        buildMenu();
      }
      render();
    }

    async function share() {
      if (!(await copy(origin, { doc }))) return;
      const row = list.querySelector('[data-id="share"]');
      if (row) flashCopied(row, { label: SHARE_COPY.linkCopied, detail: origin.replace(/^https?:\/\//, ''), ms: config.hud.toastMs, doc });
    }

    function choose(id) {
      if (id === 'share') share();
      else finish(id);
    }

    function onKeydown(event) {
      // Enter or Space on a console button clicks it; the menu must not choose as well.
      if (event.target.closest?.('.bridge')) return;
      const result = titleMenuKey(menu, event.code);
      if (result.choice) {
        event.preventDefault();
        pendingSelect = event.code;
      } else if (result.menu !== menu) {
        event.preventDefault();
        menu = result.menu;
        render();
      }
    }

    function onKeyup(event) {
      if (event.code !== pendingSelect) return;
      event.preventDefault();
      pendingSelect = null;
      choose(selectedItem(menu));
    }

    function onPointerOver(event) {
      const row = event.target.closest('.title-screen__item');
      if (!row) return;
      const next = pointAt(menu, row.dataset.id);
      if (next === menu) return;
      menu = next;
      render();
    }

    function onClick(event) {
      const row = event.target.closest('.title-screen__item');
      if (!row || row.classList.contains('is-disabled')) return;
      choose(row.dataset.id);
    }

    // The words that do not hang on the account, in the language in force; apply() draws the rest.
    // The state (cursor, account, board rows, notice) stays as it is.
    function relabel() {
      art.setAttribute('alt', TITLE_COPY.logoAlt);
      logo.setAttribute('alt', TITLE_COPY.gdmLogoAlt);
      screen.querySelector('img.title-screen__endorse')?.setAttribute('alt', TITLE_COPY.syngentaLogoAlt);
      list.setAttribute('aria-label', TITLE_COPY.menuLabel);
      if (greeting) greetingLine.textContent = lineOf(greeting) ?? '';
      buildMenu();
      bridge.relabel();
      panel?.relabel();
    }

    const offLanguage = onLanguageChange((code) => {
      relabel();
      apply();
      languagePill?.update(code);
    });

    function finish(choice) {
      if (done) return;
      done = true;
      offLanguage();
      doc.removeEventListener('keydown', onKeydown);
      doc.removeEventListener('keyup', onKeyup);
      win?.removeEventListener('resize', fitPanel);
      languagePill?.destroy();
      screen.remove();
      resolve(choice);
    }

    list.addEventListener('pointerover', onPointerOver);
    list.addEventListener('click', onClick);
    doc.addEventListener('keydown', onKeydown);
    doc.addEventListener('keyup', onKeyup);
    win?.addEventListener('resize', fitPanel);
    relabel();
    root.append(screen);
    fitPanel();
    apply();
    panel?.refresh();
    list.focus();
    accountReady?.then((fresh) => {
      if (done || !fresh) return;
      current = fresh;
      view = titleView(current, now());
      apply();
    });
    noticeReady?.then((line) => {
      if (done || !line) return;
      notice = line;
      apply();
    });
  });
}
