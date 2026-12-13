// @vitest-environment jsdom
import { describe, it, expect, vi, afterEach } from 'vitest';
import { config } from '../../shared/config.js';
import { createLanguagePill } from '../../src/ui/language-pill.js';

let host;
afterEach(() => host?.remove());

function make(current = 'en') {
  host = document.createElement('div');
  document.body.append(host);
  const onPick = vi.fn();
  const pill = createLanguagePill(host, { current, languages: config.languages.supported, onPick, doc: document });
  return { pill, onPick, button: host.querySelector('.language__button'), list: host.querySelector('.language__list') };
}

describe('createLanguagePill', () => {
  it('names the current language', () => {
    const { button } = make('es');
    expect(button.textContent).toBe('Español');
    expect(button.getAttribute('aria-label')).toContain('Español');
  });

  it('lists the three languages in config order, the current one marked', () => {
    const { button, list } = make('pt-BR');
    button.click();
    expect(list.hidden).toBe(false);
    const options = [...list.querySelectorAll('.language__option')];
    expect(options.map((o) => o.textContent)).toEqual(['English', 'Español', 'Português']);
    expect(options.map((o) => o.hasAttribute('aria-current'))).toEqual([false, false, true]);
  });

  it('picking another language calls onPick once with its code', () => {
    const { button, list, onPick } = make('en');
    button.click();
    list.querySelector('[data-code="es"]').click();
    expect(onPick).toHaveBeenCalledTimes(1);
    expect(onPick).toHaveBeenCalledWith('es');
    expect(list.hidden).toBe(true);
  });

  it('picking the current one only closes the list', () => {
    const { button, list, onPick } = make('en');
    button.click();
    list.querySelector('[data-code="en"]').click();
    expect(onPick).not.toHaveBeenCalled();
    expect(list.hidden).toBe(true);
  });

  it('Escape closes the list and does not reach window', () => {
    const { button, list } = make('en');
    const seen = vi.fn();
    window.addEventListener('keydown', seen);
    button.click();
    list.querySelector('[data-code="en"]').dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape', code: 'Escape', bubbles: true, cancelable: true }));
    window.removeEventListener('keydown', seen);
    expect(list.hidden).toBe(true);
    expect(seen).not.toHaveBeenCalled();
  });
});
