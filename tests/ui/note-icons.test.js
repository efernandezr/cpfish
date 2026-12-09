// @vitest-environment jsdom
import { describe, it, expect } from 'vitest';
import { PORTRAITS, NOTE_ICONS, noteFace } from '../../src/ui/note-icons.js';
import { DIVE_NOTES } from '../../src/ui/copy.js';

const BRAND_MARKS = { virestina: '/brand/stickers/virestina.png' };
const parse = (markup) => new DOMParser().parseFromString(markup, 'image/svg+xml').documentElement;

describe('note icons', () => {
  it('draws the six portraits and the note icons as inline SVG with no image inside', () => {
    expect(Object.keys(PORTRAITS)).toEqual(['skipper', 'doc', 'doc-old', 'lookout', 'captain', 'guest']);
    expect(Object.keys(NOTE_ICONS)).toEqual(['bug', 'ring', 'play', 'warning', 'jelly', 'egg', 'balloon']);
    for (const markup of [...Object.values(PORTRAITS), ...Object.values(NOTE_ICONS)]) {
      const element = parse(markup);
      expect(element.tagName).toBe('svg');
      expect(element.getAttribute('aria-hidden')).toBe('true');
      expect(element.querySelector('parsererror')).toBeNull();
      expect(element.querySelector('image')).toBeNull();
    }
  });

  it('gives every starting dive note a face', () => {
    for (const note of DIVE_NOTES) expect(() => noteFace(note, BRAND_MARKS), note.id).not.toThrow();
  });

  it('shows the speaker with the icon as a badge, or a portrait variant or brand mark in its place', () => {
    const byId = (id) => DIVE_NOTES.find((note) => note.id === id);
    expect(noteFace(byId('bugs'), BRAND_MARKS)).toEqual({ portrait: PORTRAITS.skipper, mark: null, badge: NOTE_ICONS.bug });
    expect(noteFace(byId('rings'), BRAND_MARKS)).toEqual({ portrait: PORTRAITS.skipper, mark: null, badge: NOTE_ICONS.ring });
    expect(noteFace(byId('eggs'), BRAND_MARKS)).toEqual({ portrait: PORTRAITS.lookout, mark: null, badge: NOTE_ICONS.egg });
    expect(noteFace(byId('jellyfish'), BRAND_MARKS)).toEqual({ portrait: PORTRAITS.lookout, mark: null, badge: NOTE_ICONS.jelly });
    expect(noteFace(byId('quiz'), BRAND_MARKS)).toEqual({ portrait: PORTRAITS.skipper, mark: null, badge: NOTE_ICONS.balloon });
    expect(noteFace(byId('marco'), BRAND_MARKS)).toEqual({ portrait: PORTRAITS['doc-old'], mark: null, badge: null });
    expect(noteFace(byId('virestina'), BRAND_MARKS)).toEqual({ portrait: null, mark: BRAND_MARKS.virestina, badge: null });
  });

  it('draws the captain with a red cap and the guest with a dashed one and a question mark (Plan 4f)', () => {
    const captain = parse(PORTRAITS.captain);
    expect([...captain.querySelectorAll('[fill]')].map((node) => node.getAttribute('fill'))).toContain('#d42a20');
    expect(captain.querySelector('[fill="#7a1712"]')).not.toBeNull();
    expect(captain.querySelector('[fill="#ffaa00"]')).not.toBeNull();
    const guest = parse(PORTRAITS.guest);
    expect(guest.querySelector('[stroke-dasharray]')).not.toBeNull();
    expect(guest.querySelector('text').textContent).toBe('?');
    // The crew radio's Skipper keeps the navy cap, so the player and the crew never look alike.
    expect(PORTRAITS.skipper).not.toContain('#d42a20');
  });

  it('refuses an icon it does not know', () => {
    expect(() => noteFace({ id: 'x', speaker: 'doc', icon: 'kite' })).toThrow(/kite/);
  });
});
