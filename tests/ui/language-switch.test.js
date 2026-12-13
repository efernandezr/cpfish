// @vitest-environment jsdom
import { afterEach, describe, it, expect, vi } from 'vitest';
import { config } from '../../shared/config.js';
import { switchLanguage } from '../../src/ui/language-switch.js';
import { language, onLanguageChange, setLanguage } from '../../src/ui/lang/index.js';
import { TITLE_COPY } from '../../src/ui/copy.js';
import { fakeStorage, refusingStorage } from '../net/fake-storage.js';

const languages = config.languages;
const where = (search = '?lang=es&debug', hash = '#x') => ({ pathname: '/', search, hash, replace: vi.fn(), reload: vi.fn() });
const fakeHistory = () => ({ state: { kept: true }, replaceState: vi.fn() });

afterEach(() => {
  setLanguage('en');
  document.documentElement.lang = 'en';
});

describe('switchLanguage', () => {
  it('stores the choice, sets <html lang>, switches live and drops lang from the address without a reload', () => {
    const storage = fakeStorage();
    const location = where();
    const history = fakeHistory();
    const heard = vi.fn();
    const off = onLanguageChange(heard);
    expect(switchLanguage('pt-BR', { storage, location, history, doc: document, languages })).toBe('pt-BR');
    off();
    expect(storage.getItem(languages.storageKey)).toBe('pt-BR');
    expect(document.documentElement.lang).toBe('pt-BR');
    expect(language).toBe('pt-BR');
    expect(heard).toHaveBeenCalledWith('pt-BR');
    expect(TITLE_COPY.start).not.toBe('START DIVE');
    expect(history.replaceState).toHaveBeenCalledWith({ kept: true }, '', '/?debug#x');
    expect(location.replace).not.toHaveBeenCalled();
    expect(location.reload).not.toHaveBeenCalled();
  });

  it('leaves the address alone when it holds no lang', () => {
    const history = fakeHistory();
    switchLanguage('es', { storage: fakeStorage(), location: where('?debug', ''), history, doc: document, languages });
    expect(history.replaceState).not.toHaveBeenCalled();
    switchLanguage('en', { storage: fakeStorage(), location: where('', ''), history, doc: document, languages });
    expect(history.replaceState).not.toHaveBeenCalled();
  });

  it('when storage refuses, puts ?lang= in the address in place, so a later reload keeps the language', () => {
    const location = where();
    const history = fakeHistory();
    switchLanguage('es', { storage: refusingStorage, location, history, doc: document, languages });
    expect(history.replaceState).toHaveBeenCalledWith({ kept: true }, '', '/?debug&lang=es#x');
    expect(language).toBe('es');
    const bare = where('', '');
    const other = fakeHistory();
    switchLanguage('pt-BR', { storage: refusingStorage, location: bare, history: other, doc: document, languages });
    expect(other.replaceState).toHaveBeenCalledWith({ kept: true }, '', '/?lang=pt-BR');
    expect(location.replace).not.toHaveBeenCalled();
    expect(bare.replace).not.toHaveBeenCalled();
  });
});
