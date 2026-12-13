// @vitest-environment jsdom
import { describe, it, expect, vi, afterEach } from 'vitest';
import { config } from '../../shared/config.js';
import { createLanguagePill } from '../../src/ui/language-pill.js';
import { setLanguage, DICTIONARIES } from '../../src/ui/lang/index.js';

let host;
afterEach(() => {
  host?.remove();
  setLanguage('en');
});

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

  it('a pick keeps the focus on the pill', () => {
    const { button, list } = make('en');
    button.click();
    list.querySelector('[data-code="es"]').click();
    expect(document.activeElement).toBe(button);
  });

  it('update redraws the name, the labels and the current mark for a new language', () => {
    const { pill, button, list } = make('en');
    setLanguage('es');
    pill.update('es');
    expect(button.textContent).toBe('Español');
    expect(button.getAttribute('aria-label')).toBe(DICTIONARIES.es['language.pill'].replace('{name}', 'Español'));
    expect(list.getAttribute('aria-label')).toBe(DICTIONARIES.es['language.label']);
    const options = [...list.querySelectorAll('.language__option')];
    expect(options.map((o) => o.hasAttribute('aria-current'))).toEqual([false, true, false]);
    button.click();
    list.querySelector('[data-code="es"]').click();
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

  it('closes on a pointerdown outside, not inside', () => {
    const { button, list } = make('en');
    button.click();
    list.dispatchEvent(new Event('pointerdown', { bubbles: true }));
    expect(list.hidden).toBe(false);
    document.body.dispatchEvent(new Event('pointerdown', { bubbles: true }));
    expect(list.hidden).toBe(true);
    expect(button.getAttribute('aria-expanded')).toBe('false');
  });

  it('closes when focus leaves the pill, and removes its listeners on destroy', () => {
    const { pill, button, list } = make('en');
    button.click();
    list.querySelector('[data-code="es"]').dispatchEvent(new FocusEvent('focusout', { bubbles: true, relatedTarget: document.body }));
    expect(list.hidden).toBe(true);
    button.click();
    const remove = vi.spyOn(document, 'removeEventListener');
    pill.destroy();
    expect(remove).toHaveBeenCalledWith('pointerdown', expect.any(Function), true);
    remove.mockRestore();
  });

  it('uses aria-expanded with aria-controls and no aria-haspopup', () => {
    const { button, list } = make('en');
    expect(button.getAttribute('aria-controls')).toBe(list.id);
    expect(button.hasAttribute('aria-haspopup')).toBe(false);
  });

  it('keeps Enter inside the pill, leaves Tab alone, and lets Escape through while closed', () => {
    const { button, list } = make('en');
    const seen = vi.fn();
    document.addEventListener('keydown', seen);
    button.click();
    const option = list.querySelector('[data-code="es"]');
    option.dispatchEvent(new KeyboardEvent('keydown', { key: 'Enter', code: 'Enter', bubbles: true, cancelable: true }));
    expect(seen).not.toHaveBeenCalled();
    const tab = new KeyboardEvent('keydown', { key: 'Tab', code: 'Tab', bubbles: true, cancelable: true });
    option.dispatchEvent(tab);
    expect(tab.defaultPrevented).toBe(false);
    button.click();
    expect(list.hidden).toBe(true);
    button.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape', code: 'Escape', bubbles: true, cancelable: true }));
    expect(seen).toHaveBeenCalledTimes(1);
    document.removeEventListener('keydown', seen);
  });
});
