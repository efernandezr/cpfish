// @vitest-environment jsdom
import { describe, it, expect, beforeEach, afterEach, vi } from 'vitest';
import { showThanksCard } from '../../src/ui/thanks-card.js';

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
const box = () => root.querySelector('textarea');
const sendButton = () => root.querySelector('.thanks__send');
const items = () => [...root.querySelectorAll('.thanks__note')];
const type = (text) => {
  box().value = text;
  box().dispatchEvent(new Event('input', { bubbles: true }));
};
const key = (code, options = {}, target = document) => target.dispatchEvent(new KeyboardEvent('keydown', { code, bubbles: true, cancelable: true, ...options }));

function open({ notes = [note(3), note(2), note(1)], total = 128, send, load } = {}) {
  const loadFn = load ?? vi.fn(async () => ({ status: 200, body: { notes, total } }));
  const sendFn = send ?? vi.fn(async (body) => ({ status: 201, body: { note: { id: 99, body, createdAt: new Date(NOW).toISOString() } } }));
  const done = showThanksCard(root, { load: loadFn, send: sendFn, now: () => NOW });
  return { done, load: loadFn, send: sendFn };
}

describe('showThanksCard', () => {
  it('opens with the list from load(null), newest first, with the meta line and the count', async () => {
    const { load } = open();
    await flush();
    expect(load).toHaveBeenCalledWith(null);
    expect(items().map((li) => li.querySelector('.thanks__text').textContent)).toEqual(['note 3', 'note 2', 'note 1']);
    expect(items()[0].querySelector('.thanks__meta').textContent).toBe('Anonymous · 2 hours ago');
    expect(root.querySelector('.thanks__total').textContent).toBe('128 notes');
  });

  it('has a dialog role, a labelled text box with focus', async () => {
    open();
    await flush();
    const dialog = root.querySelector('[role="dialog"]');
    expect(dialog).not.toBeNull();
    expect(document.activeElement).toBe(box());
    expect(root.querySelector(`label[for="${box().id}"]`).textContent).toBe('What are you thankful for this year?');
    expect(box().placeholder).toBe('Thanks to...');
  });

  it('shows a note body as text, never as markup', async () => {
    open({ notes: [{ id: 1, body: '<b>hi</b>', createdAt: ago(1) }], total: 1 });
    await flush();
    expect(root.querySelector('.thanks__list b')).toBeNull();
    expect(root.querySelector('.thanks__text').textContent).toBe('<b>hi</b>');
    expect(root.querySelector('.thanks__total').textContent).toBe('1 note');
  });

  it('disables Send for empty text and past 200 characters; the counter counts code points', async () => {
    open();
    await flush();
    expect(sendButton().disabled).toBe(true);
    type('🌱ab');
    expect(root.querySelector('.thanks__counter').textContent).toBe('3 / 200');
    expect(sendButton().disabled).toBe(false);
    type('a'.repeat(201));
    expect(sendButton().disabled).toBe(true);
    expect(root.querySelector('.thanks__counter').classList.contains('is-over')).toBe(true);
    type('a'.repeat(200));
    expect(sendButton().disabled).toBe(false);
    expect(root.querySelector('.thanks__counter').classList.contains('is-over')).toBe(false);
    type('   ');
    expect(sendButton().disabled).toBe(true);
  });

  it('sends once on a double click, reads Sending... meanwhile, then empties the box and puts the note first', async () => {
    let finish;
    const send = vi.fn(() => new Promise((resolve) => { finish = resolve; }));
    open({ send });
    await flush();
    type('Thanks to the crew');
    sendButton().click();
    sendButton().click();
    expect(send).toHaveBeenCalledTimes(1);
    expect(send).toHaveBeenCalledWith('Thanks to the crew');
    expect(sendButton().textContent).toBe('Sending...');
    expect(sendButton().disabled).toBe(true);
    finish({ status: 201, body: { note: { id: 99, body: 'Thanks to the crew', createdAt: new Date(NOW).toISOString() } } });
    await flush();
    expect(box().value).toBe('');
    expect(sendButton().textContent).toBe('Send');
    expect(root.querySelector('.thanks__status').textContent).toBe('Sent. Thank you!');
    expect(items()[0].querySelector('.thanks__text').textContent).toBe('Thanks to the crew');
    expect(items()[0].querySelector('.thanks__meta').textContent).toBe('Your note · now');
    expect(root.querySelector('.thanks__total').textContent).toBe('129 notes');
  });

  it.each([
    [429, "You've sent 5 notes today. Come back tomorrow."],
    [401, 'Your session ended. Log in again from the menu to send a note.'],
    [500, "Couldn't send. Check your connection and try again."],
    [0, "Couldn't send. Check your connection and try again."],
  ])('shows the line for a %i answer and keeps the text', async (status, line) => {
    open({ send: vi.fn(async () => ({ status, body: null })) });
    await flush();
    type('keep me');
    sendButton().click();
    await flush();
    expect(root.querySelector('.thanks__status').textContent).toBe(line);
    expect(box().value).toBe('keep me');
    expect(sendButton().disabled).toBe(false);
  });

  it('treats a rejected send as the failure line', async () => {
    open({ send: vi.fn(async () => { throw new Error('offline'); }) });
    await flush();
    type('keep me');
    sendButton().click();
    await flush();
    expect(root.querySelector('.thanks__status').textContent).toBe("Couldn't send. Check your connection and try again.");
    expect(box().value).toBe('keep me');
  });

  it('says the notes cannot load while the box and Send still work', async () => {
    const { send } = open({ load: vi.fn(async () => ({ status: 500, body: null })) });
    await flush();
    expect(root.querySelector('.thanks__empty').textContent).toBe("The notes can't load right now.");
    type('still works');
    sendButton().click();
    await flush();
    expect(send).toHaveBeenCalledWith('still works');
  });

  it('says so when there are no notes', async () => {
    open({ notes: [], total: 0 });
    await flush();
    expect(root.querySelector('.thanks__empty').textContent).toBe('No notes yet. Be the first.');
  });

  it('Show more loads before the last id, appends, and goes once a page is short', async () => {
    const page1 = Array.from({ length: 50 }, (_, i) => note(100 - i));
    const page2 = [note(50), note(49)];
    const load = vi.fn(async (before) => (before ? { status: 200, body: { notes: page2, total: 52 } } : { status: 200, body: { notes: page1, total: 52 } }));
    open({ load });
    await flush();
    const more = root.querySelector('.thanks__more');
    expect(more.hidden).toBe(false);
    more.click();
    await flush();
    expect(load).toHaveBeenLastCalledWith(51);
    expect(items()).toHaveLength(52);
    expect(root.querySelector('.thanks__more').hidden).toBe(true);
  });

  it('hides Show more when the first page is short', async () => {
    open();
    await flush();
    expect(root.querySelector('.thanks__more').hidden).toBe(true);
  });

  it('Enter in the box sends; a repeated Enter does nothing', async () => {
    const { send } = open();
    await flush();
    type('hello');
    key('Enter', { repeat: true }, box());
    expect(send).not.toHaveBeenCalled();
    key('Enter', {}, box());
    expect(send).toHaveBeenCalledWith('hello');
  });

  it('ignores a held Enter right after opening', async () => {
    const { send } = open();
    key('Enter', { repeat: true });
    await flush();
    expect(send).not.toHaveBeenCalled();
  });

  it('Escape closes and resolves, removing the card', async () => {
    const { done } = open();
    await flush();
    key('Escape');
    await done;
    expect(root.querySelector('.card-backdrop--thanks')).toBeNull();
  });

  it('Back to the dive closes and resolves', async () => {
    const { done } = open();
    await flush();
    root.querySelector('.thanks__back').click();
    await done;
    expect(root.querySelector('.card-backdrop--thanks')).toBeNull();
  });

  it('ignores Enter and Escape while an IME composition is going on', async () => {
    const { send } = open();
    await flush();
    type('half');
    key('Enter', { isComposing: true }, box());
    key('Enter', { keyCode: 229 }, box());
    expect(send).not.toHaveBeenCalled();
    key('Escape', { isComposing: true });
    key('Escape', { keyCode: 229 });
    expect(root.querySelector('.card-backdrop--thanks')).not.toBeNull();
  });

  it('keeps the count unknown after a failed load, and a sent note does not make it "1 note"', async () => {
    open({ load: vi.fn(async () => ({ status: 500, body: null })) });
    await flush();
    type('still works');
    sendButton().click();
    await flush();
    expect(root.querySelector('.thanks__total').textContent).toBe('');
    expect(items()).toHaveLength(1);
  });

  it('shows a note once when it was sent before the first page came back', async () => {
    let resolveLoad;
    const load = vi.fn(() => new Promise((resolve) => { resolveLoad = resolve; }));
    open({ load });
    await flush();
    type('early bird');
    sendButton().click();
    await flush();
    resolveLoad({ status: 200, body: { notes: [{ id: 99, body: 'early bird', createdAt: ago(0) }, note(3)], total: 2 } });
    await flush();
    expect(items().map((li) => li.querySelector('.thanks__text').textContent)).toEqual(['early bird', 'note 3']);
    expect(root.querySelector('.thanks__total').textContent).toBe('2 notes');
  });

  it('says to log in again when the notes load answers 401', async () => {
    open({ load: vi.fn(async () => ({ status: 401, body: null })) });
    await flush();
    expect(root.querySelector('.thanks__empty').textContent).toBe('Your session ended. Log in again from the menu to send a note.');
  });
});
