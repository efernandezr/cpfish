// @vitest-environment jsdom
import { describe, it, expect, beforeEach, afterEach, vi } from 'vitest';
import { createThanksPrompt } from '../../src/ui/thanks-prompt.js';
import { setLanguage } from '../../src/ui/lang/index.js';

let root;
beforeEach(() => {
  root = document.createElement('div');
  document.body.append(root);
});
afterEach(() => {
  setLanguage('en');
  document.body.replaceChildren();
});

describe('createThanksPrompt', () => {
  it('is hidden until show() and hidden again by hide()', () => {
    const prompt = createThanksPrompt(root, { onWrite: () => {} });
    const pill = root.querySelector('.thanks-prompt');
    expect(prompt.visible()).toBe(false);
    expect(pill.hidden).toBe(true);
    prompt.show();
    expect(prompt.visible()).toBe(true);
    expect(pill.hidden).toBe(false);
    prompt.hide();
    expect(prompt.visible()).toBe(false);
  });

  it('has a status text and a real Write button that calls onWrite', () => {
    const onWrite = vi.fn();
    createThanksPrompt(root, { onWrite });
    expect(root.querySelector('[role="status"]').textContent).toBe('Leave a thank-you note?');
    const button = root.querySelector('button.thanks-prompt__button');
    expect(button.textContent).toContain('Write');
    expect(root.querySelector('.thanks-prompt__key').textContent).toBe('Enter');
    button.click();
    expect(onWrite).toHaveBeenCalledTimes(1);
  });

  it('has a second Read all button with the R key cap that calls onRead', () => {
    const onRead = vi.fn();
    createThanksPrompt(root, { onWrite: () => {}, onRead });
    const buttons = root.querySelectorAll('button.thanks-prompt__button');
    expect(buttons.length).toBe(2);
    expect(buttons[1].textContent).toContain('Read all');
    expect(buttons[1].querySelector('.thanks-prompt__key').textContent).toBe('R');
    buttons[1].click();
    expect(onRead).toHaveBeenCalledTimes(1);
  });

  it('relabel() rewrites the words in the language in force', () => {
    const prompt = createThanksPrompt(root, { onWrite: () => {} });
    setLanguage('es');
    prompt.relabel();
    expect(root.querySelector('[role="status"]').textContent).toBe('¿Dejas una nota de agradecimiento?');
    expect(root.querySelector('button').textContent).toContain('Escribir');
    expect(root.querySelectorAll('button')[1].textContent).toContain('Leer todas');
  });

  it('writes hidden only when it changes, since the game calls show and hide every frame', () => {
    const prompt = createThanksPrompt(root, { onWrite: () => {} });
    const pill = root.querySelector('.thanks-prompt');
    let writes = 0;
    let value = pill.hidden;
    Object.defineProperty(pill, 'hidden', { get: () => value, set: (next) => { writes += 1; value = next; } });
    prompt.hide();
    prompt.hide();
    prompt.show();
    prompt.show();
    prompt.hide();
    expect(writes).toBe(2);
  });
});
