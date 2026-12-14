// @vitest-environment jsdom
import { describe, it, expect, beforeEach, afterEach, vi } from 'vitest';
import { showThanksWall } from '../../src/ui/thanks-wall.js';
import { config } from '../../shared/config.js';

const NOW = Date.parse('2026-12-14T12:00:00Z');
const ago = (hours) => new Date(NOW - hours * 3600 * 1000).toISOString();
const note = (id, hours = 2, body = `note ${id}`) => ({ id, body, createdAt: ago(hours) });

let root;
beforeEach(() => {
  root = document.createElement('div');
  document.body.append(root);
});
afterEach(() => {
  document.body.replaceChildren();
});

const flush = () => new Promise((resolve) => setTimeout(resolve, 0));
const slips = () => [...root.querySelectorAll('.thanks-wall__slip')];
const key = (code, options = {}) => document.dispatchEvent(new KeyboardEvent('keydown', { code, bubbles: true, cancelable: true, ...options }));

function open({ notes = [note(3), note(2), note(1)], total = 128, load } = {}) {
  const loadFn = load ?? vi.fn(async () => ({ status: 200, body: { notes, total } }));
  const done = showThanksWall(root, { load: loadFn, now: () => NOW });
  return { done, load: loadFn };
}

describe('showThanksWall', () => {
  it('opens as a labelled modal dialog with focus on the X, and loads the first page', async () => {
    const { load } = open();
    await flush();
    const dialog = root.querySelector('[role="dialog"]');
    expect(dialog.getAttribute('aria-modal')).toBe('true');
    expect(root.querySelector(`#${dialog.getAttribute('aria-labelledby')}`).textContent).toBe('Thank-you board');
    expect(document.activeElement).toBe(root.querySelector('.thanks-wall__close'));
    expect(root.querySelector('.thanks-wall__close').getAttribute('aria-label')).toBe('Close');
    expect(load).toHaveBeenCalledWith(null);
  });

  it('shows each note as a slip with its text and relative time, and no author', async () => {
    open();
    await flush();
    expect(slips().map((s) => s.querySelector('.thanks-wall__text').textContent)).toEqual(['note 3', 'note 2', 'note 1']);
    expect(slips()[0].querySelector('.thanks-wall__time').textContent).toBe('2 hours ago');
    expect(root.textContent).not.toContain('Anonymous');
    expect(root.querySelector('input, textarea')).toBeNull();
  });

  it('sets a body as text, never as markup', async () => {
    open({ notes: [{ id: 1, body: '<b>x</b>', createdAt: ago(1) }], total: 1 });
    await flush();
    expect(root.querySelector('.thanks-wall__slip b')).toBeNull();
    expect(root.querySelector('.thanks-wall__text').textContent).toBe('<b>x</b>');
  });

  it('shows the total from the first successful page and nothing while unknown', async () => {
    const { done } = open({ load: vi.fn(async () => ({ status: 500, body: {} })) });
    await flush();
    expect(root.querySelector('.thanks-wall__total').textContent).toBe('');
    key('Escape');
    await done;
    root.replaceChildren();
    open({ total: 128 });
    await flush();
    expect(root.querySelector('.thanks-wall__total').textContent).toBe('128 notes from your colleagues');
  });

  it('offers Show more only after a full page, and pages by the oldest id without duplicates', async () => {
    const page1 = Array.from({ length: config.thanks.pageSize }, (_, i) => note(100 - i));
    const load = vi.fn()
      .mockResolvedValueOnce({ status: 200, body: { notes: page1, total: 60 } })
      .mockResolvedValueOnce({ status: 200, body: { notes: [note(51), note(50), note(49)], total: 60 } });
    open({ load });
    await flush();
    const more = root.querySelector('.thanks-wall__more');
    expect(more.hidden).toBe(false);
    more.click();
    await flush();
    expect(load).toHaveBeenLastCalledWith(page1[page1.length - 1].id);
    expect(slips().length).toBe(config.thanks.pageSize + 2);
    expect(more.hidden).toBe(true);
  });

  it('does not show Show more after a short first page', async () => {
    open();
    await flush();
    expect(root.querySelector('.thanks-wall__more').hidden).toBe(true);
  });

  it('shows the empty line for an empty first page', async () => {
    open({ notes: [], total: 0 });
    await flush();
    expect(root.querySelector('.thanks-wall__empty').hidden).toBe(false);
    expect(root.querySelector('.thanks-wall__empty').textContent).toBe('No notes yet. Be the first.');
  });

  it('shows loadFailed on a failed load and the session line on a 401', async () => {
    open({ load: vi.fn(async () => ({ status: 500, body: {} })) });
    await flush();
    expect(root.querySelector('.thanks-wall__empty').textContent).toBe("The notes can't load right now.");
    document.body.replaceChildren();
    root = document.createElement('div');
    document.body.append(root);
    open({ load: vi.fn(async () => ({ status: 401, body: {} })) });
    await flush();
    expect(root.querySelector('.thanks-wall__empty').textContent).toContain('session');
  });

  it('closes on the X and on Escape, resolving the promise and removing the layer', async () => {
    const first = open();
    await flush();
    root.querySelector('.thanks-wall__close').click();
    await first.done;
    expect(root.querySelector('.card-backdrop')).toBeNull();
    const second = open();
    await flush();
    key('Escape');
    await second.done;
    expect(root.querySelector('.card-backdrop')).toBeNull();
  });

  it('stops Escape so no other keydown listener sees it', async () => {
    const seen = vi.fn();
    window.addEventListener('keydown', seen);
    const { done } = open();
    await flush();
    key('Escape');
    await done;
    window.removeEventListener('keydown', seen);
    expect(seen).not.toHaveBeenCalled();
  });

  it('colours each slip from the board palette by id and tilts it by id, the same every time', async () => {
    open({ notes: [note(7), note(8)], total: 2 });
    await flush();
    const palette = config.thankBoard.colors.slips;
    const hex = (n) => `#${n.toString(16).padStart(6, '0')}`;
    const [a, b] = slips();
    const toRgb = (h) => { const n = parseInt(h.slice(1), 16); return `rgb(${n >> 16}, ${(n >> 8) & 255}, ${n & 255})`; };
    expect(a.style.background || a.style.backgroundColor).toBe(toRgb(hex(palette[7 % palette.length])));
    expect(b.style.backgroundColor).toBe(toRgb(hex(palette[8 % palette.length])));
    const tilt = (el) => parseFloat(el.style.getPropertyValue('--tilt'));
    expect(Math.abs(tilt(a))).toBeLessThanOrEqual(config.thanks.wallMaxTiltDeg);
    document.body.replaceChildren();
    root = document.createElement('div');
    document.body.append(root);
    open({ notes: [note(7)], total: 1 });
    await flush();
    expect(tilt(slips()[0])).toBe(tilt(a));
  });
});
