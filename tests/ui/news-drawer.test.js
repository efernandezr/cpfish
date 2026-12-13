// @vitest-environment jsdom
import { describe, it, expect, beforeEach, afterEach, vi } from 'vitest';
import { createNewsDrawer } from '../../src/ui/news-drawer.js';
import { NEWS_COPY } from '../../src/ui/copy.js';
import { setLanguage, DICTIONARIES } from '../../src/ui/lang/index.js';
import { fakeStorage } from '../net/fake-storage.js';

const flush = () => new Promise((resolve) => setTimeout(resolve, 0));
const ROWS = [
  { id: 3, body: 'Golden Eggs are hiding in two zones.', publishedAt: '2026-12-04T10:00:00.000Z' },
  { id: 1, body: 'The tank is open.', publishedAt: '2026-11-24T10:00:00.000Z' },
];
const press = (code, target = document) => target.dispatchEvent(new KeyboardEvent('keydown', { code, bubbles: true, cancelable: true }));

let root;
beforeEach(() => {
  root = document.createElement('div');
  document.body.append(root);
  window.innerWidth = 1440;
});
afterEach(() => {
  root.remove();
  setLanguage('en');
});

function drawer({ seen = null, rows = ROWS, reducedMotion = false } = {}) {
  const storage = fakeStorage(seen === null ? {} : { news: String(seen) });
  const load = vi.fn(async () => ({ status: 200, body: { rows } }));
  const news = createNewsDrawer(root, { load, storage, seenKey: 'news', minWidthPx: 1200, reducedMotion });
  return { news, load, storage };
}
const tab = () => root.querySelector('.news-tab');
const dot = () => root.querySelector('.news-tab__dot');

describe('createNewsDrawer', () => {
  it('shows the tab with a dot when a newer item is published, docked on the panel on the title', () => {
    const { news } = drawer({ seen: 1 });
    expect(tab().hidden).toBe(true);
    news.show('panel', 3);
    expect(tab().hidden).toBe(false);
    expect(dot().hidden).toBe(false);
    expect(tab().getAttribute('aria-label')).toBe(NEWS_COPY.tabUnread);
    expect(tab().classList.contains('news-tab--panel')).toBe(true);
    news.show('edge', 3);
    expect(tab().classList.contains('news-tab--panel')).toBe(false);
  });

  it('puts the tab on the screen edge when the title panel is hidden (narrow window)', () => {
    window.innerWidth = 1100;
    const { news } = drawer();
    news.show('panel', 1);
    expect(tab().classList.contains('news-tab--panel')).toBe(false);
  });

  it('shows no dot once the newest item was seen, or without news', () => {
    const { news } = drawer({ seen: 3 });
    news.show('edge', 3);
    expect(dot().hidden).toBe(true);
    expect(tab().getAttribute('aria-label')).toBe(NEWS_COPY.tab);
    news.setLatest(null);
    expect(dot().hidden).toBe(true);
  });

  it('opens with a click, lists the news newest first with New on unseen items, and clears the dot', async () => {
    const { news, storage } = drawer({ seen: 1 });
    news.show('panel', 3);
    tab().click();
    expect(news.isOpen()).toBe(true);
    expect(tab().classList.contains('news-tab--drawer')).toBe(true);
    await flush();
    const items = [...root.querySelectorAll('.news-drawer__item')];
    expect(items.map((item) => item.querySelector('.news-drawer__text').textContent)).toEqual([ROWS[0].body, ROWS[1].body]);
    expect(items[0].querySelector('.news-drawer__new').textContent).toBe(NEWS_COPY.fresh);
    expect(items[1].querySelector('.news-drawer__new')).toBeNull();
    expect(dot().hidden).toBe(true);
    expect(storage.data.get('news')).toBe('3');
  });

  it('opens and closes with N, closes with Escape, and keeps the keys from the screens under it', async () => {
    const { news } = drawer();
    news.show('edge', 1);
    const below = vi.fn();
    document.addEventListener('keydown', below);
    press('KeyN');
    expect(news.isOpen()).toBe(true);
    press('ArrowDown');
    press('Escape');
    expect(news.isOpen()).toBe(false);
    expect(below).not.toHaveBeenCalled();
    press('KeyN');
    press('KeyN');
    expect(news.isOpen()).toBe(false);
    document.removeEventListener('keydown', below);
  });

  it('returns focus to the tab when the drawer closes', () => {
    const { news } = drawer();
    news.show('edge', 1);
    press('KeyN');
    expect(news.isOpen()).toBe(true);
    press('Escape');
    expect(news.isOpen()).toBe(false);
    expect(document.activeElement).toBe(tab());
  });

  it('leaves the focus alone when hide() closes an open drawer, since the tab disappears too (Plan 4b)', () => {
    const { news } = drawer();
    news.show('edge', 1);
    press('KeyN');
    expect(news.isOpen()).toBe(true);
    news.hide();
    expect(news.isOpen()).toBe(false);
    expect(tab().hidden).toBe(true);
    expect(document.activeElement).not.toBe(tab());
  });

  it('ignores N while typing in a field and while hidden', () => {
    const { news } = drawer();
    const field = document.createElement('input');
    root.append(field);
    news.show('edge', 1);
    press('KeyN', field);
    expect(news.isOpen()).toBe(false);
    news.hide();
    press('KeyN');
    expect(news.isOpen()).toBe(false);
    expect(tab().hidden).toBe(true);
  });

  it('says when there is no news or it could not load', async () => {
    const { news } = drawer({ rows: [] });
    news.show('edge', null);
    news.open();
    await flush();
    expect(root.querySelector('.news-drawer__message').textContent).toBe(NEWS_COPY.empty);
    news.close();
    const broken = createNewsDrawer(root, { load: async () => ({ status: 0, body: null }), storage: fakeStorage(), seenKey: 'news', minWidthPx: 1200 });
    broken.show('edge', 1);
    broken.open();
    await flush();
    expect([...root.querySelectorAll('.news-drawer__message')].at(-1).textContent).toBe(NEWS_COPY.offline);
  });

  it('appears without sliding under reduced motion', () => {
    drawer({ reducedMotion: true });
    expect(root.querySelector('.news-drawer').classList.contains('is-still')).toBe(true);
  });

  it('shows the in-English line only when the copy has one', () => {
    expect(NEWS_COPY.inEnglish).toBe('');
    drawer();
    expect(root.querySelector('.news-drawer__english').hidden).toBe(true);
    root.replaceChildren();
    setLanguage('es');
    drawer();
    const lines = root.querySelectorAll('.news-drawer__english');
    expect(lines.length).toBe(1);
    expect(lines[0].hidden).toBe(false);
    expect(lines[0].textContent).toBe(DICTIONARIES.es['news.inEnglish']);
    expect(root.querySelector('.news-drawer__head').nextElementSibling).toBe(lines[0]);
  });

  it('a language change redraws the tab, the drawer and its open list with no new request', async () => {
    const { news, load } = drawer({ seen: 1 });
    news.show('panel', 3);
    tab().click();
    await flush();
    setLanguage('es');
    news.relabel();
    const es = DICTIONARIES.es;
    expect(root.querySelector('.news-tab__word').textContent).toBe(es['news.tab']);
    expect(root.querySelector('.news-drawer h2').textContent).toBe(es['news.title']);
    expect(root.querySelector('.news-drawer').getAttribute('aria-label')).toBe(es['news.title']);
    expect(root.querySelector('.news-drawer__english').hidden).toBe(false);
    expect(root.querySelector('.news-drawer__new').textContent).toBe(es['news.fresh']);
    expect(root.querySelector('.news-drawer__meta').textContent).toContain(new Date(ROWS[0].publishedAt).toLocaleDateString('es', { day: 'numeric', month: 'short' }));
    expect(root.querySelectorAll('.news-drawer__text')).toHaveLength(2);
    expect(news.isOpen()).toBe(true);
    expect(load).toHaveBeenCalledTimes(1);
  });

  it('marks the news items as English for screen readers', async () => {
    const { news } = drawer({ seen: 1 });
    news.show('edge', 3);
    tab().click();
    await flush();
    const items = [...root.querySelectorAll('.news-drawer__text')];
    expect(items.length).toBe(2);
    expect(items.map((el) => el.lang)).toEqual(['en', 'en']);
    expect(root.querySelector('.news-drawer__head h2').closest('[lang]')).toBeNull();
  });
});
