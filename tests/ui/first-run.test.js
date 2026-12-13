// @vitest-environment jsdom
import { describe, it, expect, vi, afterEach } from 'vitest';
import { createFirstRunShell } from '../../src/ui/first-run.js';
import { FIRST_RUN_COPY } from '../../src/ui/copy.js';
import { setLanguage, DICTIONARIES } from '../../src/ui/lang/index.js';

let root;
let shell;
afterEach(() => {
  shell?.close();
  root?.remove();
  shell = null;
  setLanguage('en');
});

function make(options = {}) {
  root = document.createElement('div');
  document.body.append(root);
  shell = createFirstRunShell(root, { doc: document, ...options });
  return shell;
}

function step(extra = {}) {
  const node = document.createElement('div');
  const button = document.createElement('button');
  button.id = 'go';
  const title = document.createElement('h2');
  title.id = 'title';
  node.append(title, button);
  return { step: 2, node, focus: button, labelledBy: 'title', ...extra };
}

const press = (target = document.body) => {
  const event = new KeyboardEvent('keydown', { code: 'Escape', key: 'Escape', bubbles: true, cancelable: true });
  target.dispatchEvent(event);
  return event;
};

describe('the first-run shell', () => {
  it('shows 2 of 4 with its label and draws earlier steps as done', () => {
    make().show(step());
    const line = root.querySelector('.first-run__progress');
    expect(line.textContent).toContain(FIRST_RUN_COPY.progress(2, 4));
    expect(line.textContent).toContain('2 of 4');
    expect(line.getAttribute('aria-label')).toBe(FIRST_RUN_COPY.progressLabel(2, 4));
    const dots = [...line.querySelectorAll('.first-run__dot')].map((d) => (d.classList.contains('is-current') ? 'current' : d.classList.contains('is-done') ? 'done' : 'todo'));
    expect(dots).toEqual(['done', 'current', 'todo', 'todo']);
  });

  it('draws a skipped step as done', () => {
    make().show(step({ step: 4, done: [3] }));
    const dots = [...root.querySelectorAll('.first-run__dot')].map((d) => d.classList.contains('is-done'));
    expect(dots).toEqual([true, true, true, false]);
  });

  it('show replaces the content and focuses the given control', () => {
    const s = make();
    s.show(step());
    expect(document.activeElement.id).toBe('go');
    expect(root.querySelector('[role=dialog]').getAttribute('aria-labelledby')).toBe('title');
    const second = step({ step: 3, labelledBy: null });
    second.node.querySelector('button').id = 'other';
    s.show(second);
    expect(root.querySelectorAll('#go').length).toBe(0);
    expect(document.activeElement.id).toBe('other');
    expect(root.querySelectorAll('.first-run__progress').length).toBe(1);
    expect(root.querySelector('[role=dialog]').hasAttribute('aria-labelledby')).toBe(false);
  });

  it("Escape goes to the step's handler and never reaches window", () => {
    const onEscape = vi.fn();
    const atWindow = vi.fn();
    window.addEventListener('keydown', atWindow);
    make().show(step({ onEscape }));
    const event = press();
    window.removeEventListener('keydown', atWindow);
    expect(onEscape).toHaveBeenCalledTimes(1);
    expect(atWindow).not.toHaveBeenCalled();
    expect(event.defaultPrevented).toBe(true);
  });

  it('Escape with no handler does nothing and still stops at the shell', () => {
    const atWindow = vi.fn();
    window.addEventListener('keydown', atWindow);
    make().show(step({ onEscape: null }));
    press();
    window.removeEventListener('keydown', atWindow);
    expect(atWindow).not.toHaveBeenCalled();
  });

  it('a card opened over the step gets Escape first and the step does not go back', async () => {
    const onEscape = vi.fn();
    make().show(step({ onEscape }));
    const { showCard } = await import('../../src/ui/cards.js');
    const closed = showCard(root, { title: 'Card', lines: ['x'], buttons: [{ id: 'ok', label: 'OK' }] }, { closeOnEscape: true });
    expect(root.querySelector('.first-run ~ .card-backdrop')).not.toBeNull();
    press();
    await expect(closed).resolves.toBe('ok');
    expect(root.querySelector('.card-backdrop')).toBeNull();
    expect(onEscape).not.toHaveBeenCalled();
    press();
    expect(onEscape).toHaveBeenCalledTimes(1);
  });

  it('close removes the layer and its listener', () => {
    const onEscape = vi.fn();
    const s = make();
    s.show(step({ onEscape }));
    s.close();
    expect(root.querySelector('.first-run')).toBeNull();
    const atWindow = vi.fn();
    window.addEventListener('keydown', atWindow);
    press();
    window.removeEventListener('keydown', atWindow);
    expect(onEscape).not.toHaveBeenCalled();
    expect(atWindow).toHaveBeenCalledTimes(1);
  });
});

describe('createFirstRunShell, a language change', () => {
  it("keeps the open step, calls its relabel, redraws the progress line and flips the card", () => {
    const timers = [];
    make({ flipMs: 250, setTimer: (fn, ms) => timers.push({ fn, ms }), clearTimer: () => {} });
    const relabel = vi.fn();
    const shown = step({ relabel });
    shell.show(shown);
    const node = shown.node;
    setLanguage('es');
    expect(relabel).toHaveBeenCalledWith('es');
    expect(root.querySelector('.first-run__panel').firstElementChild).toBe(node);
    expect(root.querySelector('.first-run__count').textContent).toBe(DICTIONARIES.es['firstRun.progress'].replace('{step}', '2').replace('{total}', '4'));
    const panel = root.querySelector('.first-run__panel');
    expect(panel.classList.contains('is-flipping')).toBe(true);
    expect(panel.style.getPropertyValue('--flip-ms')).toBe('250ms');
    expect(timers.at(-1).ms).toBe(250);
    timers.at(-1).fn();
    expect(panel.classList.contains('is-flipping')).toBe(false);
  });

  it('does not flip under reduced motion', () => {
    make({ flipMs: 250, reducedMotion: true });
    shell.show(step());
    setLanguage('es');
    expect(root.querySelector('.first-run__panel').classList.contains('is-flipping')).toBe(false);
  });

  it('stops listening once closed', () => {
    make({ flipMs: 250 });
    const relabel = vi.fn();
    shell.show(step({ relabel }));
    shell.close();
    setLanguage('es');
    expect(relabel).not.toHaveBeenCalled();
  });
});
