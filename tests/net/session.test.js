import { describe, it, expect } from 'vitest';
import { browserStorage, browserSession, loadMe, saveMe, clearMe, lastNewsSeen, markNewsSeen, newsUnread, loadInvite, saveInvite, clearInvite, takeReloadFlag, loadFirstRunMark, saveFirstRunMark } from '../../src/net/session.js';
import { fakeStorage, refusingStorage } from './fake-storage.js';

describe('the cached me and the news last seen', () => {
  const me = { player: { id: 'p1', name: 'Ana Silva', email: 'a', role: 'player', hidden: false }, team: null, settings: {}, news: { latestId: 3 } };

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

  it('remembers the newest news id seen, never going back', () => {
    const storage = fakeStorage();
    expect(lastNewsSeen(storage, 'news')).toBe(0);
    markNewsSeen(storage, 'news', 4);
    markNewsSeen(storage, 'news', 2);
    expect(lastNewsSeen(storage, 'news')).toBe(4);
    expect(lastNewsSeen(fakeStorage({ news: 'x' }), 'news')).toBe(0);
    expect(lastNewsSeen(refusingStorage, 'news')).toBe(0);
    expect(() => markNewsSeen(refusingStorage, 'news', 5)).not.toThrow();
  });

  it('shows the dot only for a published item newer than the one seen', () => {
    expect(newsUnread(5, 4)).toBe(true);
    expect(newsUnread(4, 4)).toBe(false);
    expect(newsUnread(1, 0)).toBe(true);
    expect(newsUnread(null, 0)).toBe(false);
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

describe('takeReloadFlag', () => {
  it('takeReloadFlag answers true once', () => {
    const session = fakeStorage({ flag: '1', other: 'x' });
    expect(takeReloadFlag(session, 'flag')).toBe(true);
    expect(takeReloadFlag(session, 'flag')).toBe(false);
    expect(session.getItem('other')).toBe('x');
    expect(takeReloadFlag(refusingStorage, 'flag')).toBe(false);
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
