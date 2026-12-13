// @vitest-environment jsdom
import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';
import { config } from '../../shared/config.js';
import { createDiveRadio } from '../../src/ui/dive-radio.js';
import { DIVE_NOTES } from '../../src/ui/copy.js';
import { setLanguage, DICTIONARIES } from '../../src/ui/lang/index.js';

const notes = config.notes;
const BRAND_MARKS = { virestina: '/brand/stickers/virestina.png' };
const note = (id) => DIVE_NOTES.find((entry) => entry.id === id);
const typingMs = (entry) => [...entry.text].length * (1000 / notes.typeCharsPerSec);

let root;
let radio;
let changes;

function make(options = {}) {
  changes = [];
  radio = createDiveRadio(root, { notes, brandMarks: BRAND_MARKS, onOpenChange: (open) => changes.push(open), ...options });
  return radio;
}

const element = () => root.querySelector('.radio');

beforeEach(() => {
  vi.useFakeTimers();
  root = document.createElement('div');
  document.body.append(root);
});

afterEach(() => {
  radio?.dispose();
  root.remove();
  vi.useRealTimers();
});

describe('createDiveRadio', () => {
  it('starts closed', () => {
    make();
    expect(radio.isOpen()).toBe(false);
    expect(element().classList.contains('is-open')).toBe(false);
  });

  it('shows the speaker line and the face in the category color, and types the text in', () => {
    make();
    const swarm = note('swarm');
    radio.showNote(swarm);
    expect(radio.isOpen()).toBe(true);
    expect(changes).toEqual([true]);
    expect(element().classList.contains('radio--alert')).toBe(true);
    expect(element().querySelector('.radio__who').textContent).toBe('Lookout · alert');
    expect(element().querySelector('.radio__face svg')).not.toBeNull();
    expect(element().querySelector('.radio__badge svg')).not.toBeNull();
    expect(element().classList.contains('is-typing')).toBe(true);
    expect(element().querySelector('.radio__text').textContent).toBe('');
    vi.advanceTimersByTime(typingMs(swarm) / 2);
    const half = element().querySelector('.radio__text').textContent;
    expect(half.length).toBeGreaterThan(0);
    expect(swarm.text.startsWith(half)).toBe(true);
    vi.advanceTimersByTime(typingMs(swarm) / 2 + 1);
    expect(element().querySelector('.radio__text').textContent).toBe(swarm.text);
    expect(element().classList.contains('is-typing')).toBe(false);
  });

  it('gives screen readers the whole note at once, and hides the typed copy from them', () => {
    make();
    radio.showNote(note('bugs'));
    const live = element().querySelector('[aria-live="polite"]');
    expect(live.textContent).toBe(`Skipper · tip: ${note('bugs').text}`);
    expect(element().querySelector('.radio__text').getAttribute('aria-hidden')).toBe('true');
  });

  it('hides itself showSec after the text has typed in', () => {
    make();
    radio.showNote(note('bugs'));
    vi.advanceTimersByTime(typingMs(note('bugs')) + notes.showSec * 1000 - 50);
    expect(radio.isOpen()).toBe(true);
    vi.advanceTimersByTime(100);
    expect(radio.isOpen()).toBe(false);
    expect(element().classList.contains('is-open')).toBe(false);
    expect(changes).toEqual([true, false]);
  });

  it('closes on a click and on hide(), and stops typing', () => {
    make();
    radio.showNote(note('videos'));
    element().click();
    expect(radio.isOpen()).toBe(false);
    radio.showNote(note('videos'));
    radio.hide();
    vi.advanceTimersByTime(10000);
    expect(element().querySelector('.radio__text').textContent.length).toBeLessThan(note('videos').text.length);
    expect(changes).toEqual([true, false, true, false]);
  });

  it('shows a brand mark or a portrait variant in the portrait place, with no badge', () => {
    make();
    radio.showNote(note('virestina'));
    expect(element().querySelector('.radio__face img').getAttribute('src')).toBe(BRAND_MARKS.virestina);
    expect(element().querySelector('.radio__face img').getAttribute('alt')).toBe('');
    expect(element().querySelector('.radio__badge')).toBeNull();
    expect(element().classList.contains('radio--fact')).toBe(true);
    radio.showNote(note('marco'));
    expect(element().querySelector('.radio__face img')).toBeNull();
    expect(element().querySelector('.radio__face svg')).not.toBeNull();
    expect(element().querySelector('.radio__badge')).toBeNull();
    expect(element().classList.contains('radio--alert')).toBe(false);
  });

  it('shows the whole text at once under reduced motion', () => {
    make({ reducedMotion: true });
    radio.showNote(note('eggs'));
    expect(element().querySelector('.radio__text').textContent).toBe(note('eggs').text);
    expect(element().classList.contains('is-typing')).toBe(false);
    vi.advanceTimersByTime(notes.showSec * 1000 + 1);
    expect(radio.isOpen()).toBe(false);
  });

  it('tells "Esc to close" and removes itself on dispose', () => {
    make();
    expect(element().querySelector('.radio__close').textContent).toBe('Esc to close');
    radio.dispose();
    expect(element()).toBeNull();
    radio = null;
  });
});

describe('createDiveRadio, a language change', () => {
  afterEach(() => setLanguage('en'));

  it('redraws its own labels', () => {
    make();
    setLanguage('es');
    radio.relabel();
    expect(element().getAttribute('aria-label')).toBe(DICTIONARIES.es['diveRadio.regionLabel']);
    expect(root.querySelector('.radio__close').textContent).toBe(DICTIONARIES.es['diveRadio.close']);
    expect(note('bugs').text).toBe(DICTIONARIES.es['notes.bugs']);
  });
});
