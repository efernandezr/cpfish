// @vitest-environment jsdom
import { describe, it, expect, vi } from 'vitest';
import { copyText, flashCopied } from '../../src/ui/share.js';
import { DICTIONARIES } from '../../src/ui/lang/index.js';

describe('copyText', () => {
  it('uses the clipboard when there is one', async () => {
    const clipboard = { writeText: vi.fn(async () => {}) };
    expect(await copyText('hello', { clipboard })).toBe(true);
    expect(clipboard.writeText).toHaveBeenCalledWith('hello');
  });

  it('falls back to a hidden field and the copy command when the clipboard refuses', async () => {
    const clipboard = { writeText: vi.fn(async () => Promise.reject(new Error('NotAllowedError'))) };
    let selected = null;
    document.execCommand = vi.fn(() => {
      selected = document.querySelector('.share-field')?.value ?? null;
      return true;
    });
    expect(await copyText('fallback text', { clipboard })).toBe(true);
    expect(selected).toBe('fallback text');
    expect(document.querySelector('.share-field')).toBeNull();
  });

  it('says false when neither works', async () => {
    document.execCommand = vi.fn(() => false);
    expect(await copyText('x', { clipboard: null })).toBe(false);
  });
});

describe('flashCopied', () => {
  function setup() {
    const button = document.createElement('button');
    button.textContent = 'Share';
    const timers = [];
    const cleared = [];
    const options = {
      ms: 1800,
      setTimer: (fn, ms) => timers.push({ fn, ms }) && timers.length,
      clearTimer: (id) => cleared.push(id),
    };
    return { button, timers, cleared, options };
  }

  it('lays a green status reading the label over the button and takes it away after ms', () => {
    const { button, timers, options } = setup();
    const flash = flashCopied(button, { label: 'Link copied', ...options });
    expect(flash.className).toBe('copied-flash');
    expect(flash.getAttribute('role')).toBe('status');
    expect(flash.textContent).toBe('Link copied');
    expect(flash.querySelector('svg')).not.toBeNull();
    expect(button.classList.contains('is-copied')).toBe(true);
    expect(button.firstChild.textContent).toBe('Share');
    expect(button.querySelector('.copied-flash__detail')).toBeNull();
    expect(timers[0].ms).toBe(1800);
    timers[0].fn();
    expect(button.classList.contains('is-copied')).toBe(false);
    expect(button.querySelector('.copied-flash')).toBeNull();
    expect(button.textContent).toBe('Share');
  });

  it('shows the detail as text in a tag above, and drops it with the layer', () => {
    const { button, timers, options } = setup();
    flashCopied(button, { label: 'Link copied', detail: '<b>deep-harvest.example</b>', ...options });
    const tag = button.querySelector('.copied-flash__detail');
    expect(tag.textContent).toBe('<b>deep-harvest.example</b>');
    expect(tag.querySelector('b')).toBeNull();
    expect(tag.getAttribute('aria-hidden')).toBe('true');
    timers[0].fn();
    expect(button.querySelector('.copied-flash__detail')).toBeNull();
  });

  it('restarts on a second press with one layer, not two', () => {
    const { button, timers, cleared, options } = setup();
    flashCopied(button, { label: 'Copied', detail: 'x', ...options });
    flashCopied(button, { label: 'Copied', detail: 'x', ...options });
    expect(button.querySelectorAll('.copied-flash')).toHaveLength(1);
    expect(button.querySelectorAll('.copied-flash__detail')).toHaveLength(1);
    expect(cleared).toEqual([undefined, 1]);
    timers[1].fn();
    expect(button.querySelector('.copied-flash')).toBeNull();
  });

  it('has the label in every language', () => {
    for (const code of Object.keys(DICTIONARIES)) {
      expect(DICTIONARIES[code]['share.linkCopied'], code).toBeTruthy();
    }
  });
});
