// @vitest-environment jsdom
import { describe, it, expect, vi } from 'vitest';
import { copyText, showCopied } from '../../src/ui/share.js';
import { SHARE_COPY } from '../../src/ui/copy.js';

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

describe('showCopied', () => {
  it('shows the Copied toast and removes it after the toast time', () => {
    const root = document.createElement('div');
    let later;
    const toast = showCopied(root, { ms: 1800, setTimer: (fn, ms) => (later = { fn, ms }) });
    expect(toast.textContent).toBe(SHARE_COPY.copied);
    expect(toast.getAttribute('role')).toBe('status');
    expect(later.ms).toBe(1800);
    later.fn();
    expect(root.querySelector('.copied-toast')).toBeNull();
  });
});
