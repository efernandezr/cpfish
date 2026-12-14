import { describe, it, expect } from 'vitest';
import { browserStorage, browserSession, loadMe, saveMe, clearMe, loadInvite, saveInvite, clearInvite, loadFirstRunMark, saveFirstRunMark, markQuickReturn, takeQuickReturn } from '../../src/net/session.js';
import { fakeStorage, refusingStorage } from './fake-storage.js';

describe('the cached me', () => {
  const me = { player: { id: 'p1', name: 'Ana Silva', email: 'a', role: 'player', hidden: false }, team: null, settings: {} };

  it('keeps a copy of the last me answer, and forgets it on log out', () => {
    const storage = fakeStorage();
    saveMe(storage, 'me', me);
    expect(loadMe(storage, 'me')).toEqual(me);
    clearMe(storage, 'me');
    expect(loadMe(storage, 'me')).toBeNull();
  });

  it('reads nothing from a broken entry or one without a player', () => {
    expect(loadMe(fakeStorage({ me: '{nope' }), 'me')).toBeNull();
    expect(loadMe(fakeStorage({ me: JSON.stringify({ team: null }) }), 'me')).toBeNull();
    expect(loadMe(refusingStorage, 'me')).toBeNull();
    expect(() => saveMe(refusingStorage, 'me', me)).not.toThrow();
    expect(() => clearMe(null, 'me')).not.toThrow();
  });
});

describe('browserStorage', () => {
  it('never throws, whatever the browser does', () => {
    expect(() => browserStorage()).not.toThrow();
  });
});

describe('the pending invite code', () => {
  it('keeps a code until it is cleared, and reads only a real code back', () => {
    const storage = fakeStorage();
    expect(loadInvite(storage, 'invite')).toBeNull();
    saveInvite(storage, 'invite', 'K7QM2P');
    expect(loadInvite(storage, 'invite')).toBe('K7QM2P');
    clearInvite(storage, 'invite');
    expect(loadInvite(storage, 'invite')).toBeNull();
    expect(loadInvite(fakeStorage({ invite: 'nope' }), 'invite')).toBeNull();
  });

  it('never throws when the browser refuses storage', () => {
    expect(loadInvite(refusingStorage, 'invite')).toBeNull();
    expect(() => saveInvite(refusingStorage, 'invite', 'K7QM2P')).not.toThrow();
    expect(() => clearInvite(null, 'invite')).not.toThrow();
    expect(() => browserSession()).not.toThrow();
  });
});

describe('the first-run mark', () => {
  it('the first-run mark is false until saved, then true', () => {
    const storage = fakeStorage();
    expect(loadFirstRunMark(storage, 'fr')).toBe(false);
    saveFirstRunMark(storage, 'fr');
    expect(loadFirstRunMark(storage, 'fr')).toBe(true);
  });

  it('a storage that throws reads as no mark', () => {
    expect(loadFirstRunMark(refusingStorage, 'fr')).toBe(false);
    expect(() => saveFirstRunMark(refusingStorage, 'fr')).not.toThrow();
    expect(loadFirstRunMark(null, 'fr')).toBe(false);
  });
});

describe('the quick return mark', () => {
  it('is read once: the first take says true and removes it', () => {
    const tab = fakeStorage();
    expect(takeQuickReturn(tab, 'qr')).toBe(false);
    markQuickReturn(tab, 'qr');
    expect(tab.data.get('qr')).toBe('1');
    expect(takeQuickReturn(tab, 'qr')).toBe(true);
    expect(takeQuickReturn(tab, 'qr')).toBe(false);
  });

  it('a storage that throws or is missing means a full loading screen', () => {
    expect(() => markQuickReturn(refusingStorage, 'qr')).not.toThrow();
    expect(takeQuickReturn(refusingStorage, 'qr')).toBe(false);
    expect(takeQuickReturn(null, 'qr')).toBe(false);
  });
});
