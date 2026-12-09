// @vitest-environment jsdom
import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';
import { createTankDim } from '../../src/ui/tank-dim.js';

let root;

beforeEach(() => {
  vi.useFakeTimers();
  root = document.createElement('div');
  root.append(document.createElement('span'));
  document.body.append(root);
});

afterEach(() => {
  root.remove();
  vi.useRealTimers();
});

describe('createTankDim', () => {
  it('sits first in the UI root, under the HUD and the video, hidden from screen readers', () => {
    const dim = createTankDim(root, { opacity: 0.62 });
    expect(root.firstElementChild).toBe(dim.element);
    expect(dim.element.getAttribute('aria-hidden')).toBe('true');
    expect(dim.element.style.getPropertyValue('--dim-opacity')).toBe('0.62');
  });

  it('dims over the given milliseconds and resolves when done', async () => {
    const dim = createTankDim(root, { opacity: 0.62 });
    let done = false;
    dim.show(400).then(() => {
      done = true;
    });
    expect(dim.element.classList.contains('is-on')).toBe(true);
    expect(dim.element.style.getPropertyValue('--dim-ms')).toBe('400ms');
    await vi.advanceTimersByTimeAsync(399);
    expect(done).toBe(false);
    await vi.advanceTimersByTimeAsync(1);
    expect(done).toBe(true);
  });

  it('changes at once with 0 ms (reduced motion)', async () => {
    const dim = createTankDim(root, { opacity: 0.62 });
    await dim.show(0);
    expect(dim.element.classList.contains('is-on')).toBe(true);
    await dim.hide(0);
    expect(dim.element.classList.contains('is-on')).toBe(false);
  });
});
