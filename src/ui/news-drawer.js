import { NEWS_COPY, newsDate } from './copy.js';
import { lastNewsSeen, markNewsSeen, newsUnread } from '../net/session.js';

// The News tab and drawer (Plan 4 spec 4.5, mockup 05). game.js shows the tab on the title, the
// pause card and the End card, and hides it while the player drives or a video plays. show(
// placement, latestId): 'panel' docks the tab on the left edge of the title's leaderboard panel
// (while the window is at least minWidthPx wide, else on the screen edge), 'edge' on the right
// screen edge; a dot shows when latestId is newer than the id last seen. Click or N opens the
// drawer from the right with the latest news (load: the news call of src/net/api.js); Escape, N or
// the tab closes it, and while it is open no other screen hears the keys. Opening marks the newest
// id seen. Reduced motion: the drawer appears without sliding. storage and seenKey: where the
// last seen id lives (config.net.storageKeys.news). relabel() redraws every word in the language
// in force, the list from what it already shows (no new request); the news texts stay English (a
// language change, Task 11b).
export function createNewsDrawer(root, { load, storage, seenKey, minWidthPx, reducedMotion = false, doc = document }) {
  const win = doc.defaultView;
  const tab = doc.createElement('button');
  tab.type = 'button';
  tab.className = 'news-tab';
  tab.hidden = true;
  tab.innerHTML = '<span class="news-tab__dot" hidden></span><span class="news-tab__word"></span>';
  const dot = tab.querySelector('.news-tab__dot');

  const shade = doc.createElement('div');
  shade.className = 'news-shade';
  shade.hidden = true;
  const drawer = doc.createElement('aside');
  drawer.className = reducedMotion ? 'news-drawer is-still' : 'news-drawer';
  drawer.setAttribute('role', 'dialog');
  drawer.setAttribute('aria-modal', 'true');
  drawer.hidden = true;
  drawer.innerHTML = '<div class="news-drawer__head"><h2></h2><span></span></div><p class="news-drawer__english"></p><div class="news-drawer__list"></div>';
  const list = drawer.querySelector('.news-drawer__list');
  // News stays in English (spec decision 8); in another language one line under the title says so.
  const english = drawer.querySelector('.news-drawer__english');
  root.append(shade, drawer, tab);

  let placement = 'edge';
  let latestId = null;
  let open = false;
  let request = 0;
  // What the list shows: { line } (a NEWS_COPY key) or { rows, seenBefore }, drawn again on relabel.
  let listView = null;

  function place() {
    const besidePanel = placement === 'panel' && (win?.innerWidth ?? 0) >= minWidthPx;
    tab.classList.toggle('news-tab--panel', besidePanel && !open);
    tab.classList.toggle('news-tab--drawer', open);
  }

  function refreshDot() {
    const unread = newsUnread(latestId, lastNewsSeen(storage, seenKey));
    dot.hidden = !unread;
    tab.setAttribute('aria-label', unread ? NEWS_COPY.tabUnread : NEWS_COPY.tab);
  }

  function line(key) {
    listView = { line: key };
    const note = doc.createElement('p');
    note.className = 'news-drawer__message';
    note.setAttribute('role', 'status');
    note.textContent = NEWS_COPY[key];
    list.replaceChildren(note);
  }

  function drawRows(rows, seenBefore) {
    listView = { rows, seenBefore };
    list.replaceChildren(
      ...rows.map((row) => {
        const item = doc.createElement('article');
        item.className = 'news-drawer__item';
        const meta = doc.createElement('div');
        meta.className = 'news-drawer__meta';
        meta.textContent = newsDate(row.publishedAt);
        if (row.id > seenBefore) {
          const fresh = doc.createElement('span');
          fresh.className = 'news-drawer__new';
          fresh.textContent = NEWS_COPY.fresh;
          meta.append(fresh);
        }
        const text = doc.createElement('p');
        text.className = 'news-drawer__text';
        // News is written in English (spec decision 8), also on a Spanish or Portuguese page.
        text.lang = 'en';
        text.textContent = row.body;
        item.append(meta, text);
        return item;
      }),
    );
  }

  function relabel() {
    tab.querySelector('.news-tab__word').textContent = NEWS_COPY.tab;
    drawer.setAttribute('aria-label', NEWS_COPY.title);
    drawer.querySelector('h2').textContent = NEWS_COPY.title;
    drawer.querySelector('.news-drawer__head span').textContent = NEWS_COPY.close;
    english.textContent = NEWS_COPY.inEnglish;
    english.hidden = !NEWS_COPY.inEnglish;
    refreshDot();
    if (listView?.line) line(listView.line);
    else if (listView?.rows) drawRows(listView.rows, listView.seenBefore);
  }

  async function fill(seenBefore) {
    request += 1;
    const mine = request;
    line('loading');
    const answer = await load();
    if (mine !== request || !open) return;
    if (answer?.status !== 200 || !Array.isArray(answer.body?.rows)) return line('offline');
    const rows = answer.body.rows;
    if (rows.length === 0) return line('empty');
    drawRows(rows, seenBefore);
    const newest = Math.max(...rows.map((row) => row.id));
    markNewsSeen(storage, seenKey, newest);
    refreshDot();
  }

  function openDrawer() {
    if (open || tab.hidden) return;
    open = true;
    const seenBefore = lastNewsSeen(storage, seenKey);
    drawer.hidden = false;
    shade.hidden = false;
    tab.setAttribute('aria-expanded', 'true');
    place();
    if (Number.isInteger(latestId)) markNewsSeen(storage, seenKey, latestId);
    refreshDot();
    fill(seenBefore);
    drawer.setAttribute('tabindex', '-1');
    drawer.focus();
  }

  // focus: the News tab takes the focus back (Escape, N, the shade, the tab). hide() closes without
  // it: the tab is about to disappear, and the screen that opens next focuses its own control.
  function closeDrawer({ focus = true } = {}) {
    if (!open) return;
    open = false;
    drawer.hidden = true;
    shade.hidden = true;
    tab.setAttribute('aria-expanded', 'false');
    place();
    if (focus) tab.focus();
  }

  // Capture phase on the document: runs before the title menu's and the cards' own listeners.
  function onKeydown(event) {
    if (tab.hidden) return;
    const typing = /^(INPUT|TEXTAREA|SELECT)$/.test(event.target?.tagName ?? '');
    if (event.code === 'KeyN' && !typing) {
      event.preventDefault();
      event.stopPropagation();
      if (open) closeDrawer();
      else openDrawer();
      return;
    }
    if (!open) return;
    if (event.code === 'Tab') return;
    event.stopPropagation();
    if (event.code === 'Escape') {
      event.preventDefault();
      closeDrawer();
    }
  }

  tab.addEventListener('click', () => (open ? closeDrawer() : openDrawer()));
  shade.addEventListener('click', () => closeDrawer());
  doc.addEventListener('keydown', onKeydown, true);
  doc.addEventListener('keyup', (event) => {
    if (open || (event.code === 'KeyN' && !tab.hidden)) event.stopPropagation();
  }, true);
  win?.addEventListener('resize', place);
  relabel();

  return {
    relabel,
    show(where, newest = latestId) {
      placement = where;
      latestId = newest;
      tab.hidden = false;
      place();
      refreshDot();
    },
    setLatest(newest) {
      latestId = newest;
      refreshDot();
    },
    hide() {
      closeDrawer({ focus: false });
      tab.hidden = true;
    },
    open: openDrawer,
    close: () => closeDrawer(),
    isOpen: () => open,
  };
}
