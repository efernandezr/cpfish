import { describe, it, expect, vi } from 'vitest';
import { config } from '../../shared/config.js';
import { switchLanguage } from '../../src/ui/language-switch.js';
import { fakeStorage, refusingStorage } from '../net/fake-storage.js';

const languages = config.languages;
const where = (search = '?lang=es&debug', hash = '#x') => ({ pathname: '/', search, hash, replace: vi.fn() });

describe('switchLanguage', () => {
  it('stores the choice, flags the reload and drops lang from the address', () => {
    const storage = fakeStorage();
    const session = fakeStorage();
    const location = where();
    switchLanguage('pt-BR', { storage, session, location, languages });
    expect(storage.getItem(languages.storageKey)).toBe('pt-BR');
    expect(session.getItem(languages.reloadKey)).toBe('1');
    expect(location.replace).toHaveBeenCalledWith('/?debug#x');
  });

  it('still reloads when storage refuses', () => {
    const location = where();
    switchLanguage('es', { storage: refusingStorage, session: refusingStorage, location, languages });
    expect(location.replace).toHaveBeenCalledWith('/?debug&lang=es#x');
    const bare = where('', '');
    switchLanguage('pt-BR', { storage: refusingStorage, session: null, location: bare, languages });
    expect(bare.replace).toHaveBeenCalledWith('/?lang=pt-BR');
  });

  it('leaves the other sessionStorage keys alone', () => {
    const session = fakeStorage({ 'deep-harvest-join': 'K7QM2P' });
    switchLanguage('es', { storage: fakeStorage(), session, location: where(), languages });
    expect(session.getItem('deep-harvest-join')).toBe('K7QM2P');
  });
});
