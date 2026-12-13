// @vitest-environment jsdom
import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';
import { createHud } from '../../src/ui/hud.js';
import { setLanguage, DICTIONARIES } from '../../src/ui/lang/index.js';
import { CONTROLS_LINE, END_CARD, scoreLabel, piecesFoundLabel, eggsCounter } from '../../src/ui/copy.js';

const PIECES = [
  { id: 1, color: 0x10c0c8 },
  { id: 2, color: 0xe0106a },
  { id: 3, color: 0xffb300 },
  { id: 4, color: 0x7ed957 },
  { id: 5, color: 0x9b6bff },
];

let root;
let hud;

beforeEach(() => {
  vi.useFakeTimers();
  root = document.createElement('div');
  document.body.append(root);
  hud = createHud(root, { pieces: PIECES, hintText: 'W/S forward and back', hintSeconds: 20, toastMs: 1800, maxToasts: 3 });
});

afterEach(() => {
  hud.dispose();
  root.remove();
  vi.useRealTimers();
});

const segments = () => [...root.querySelectorAll('.hud__segment')];
const found = () => segments().filter((segment) => segment.classList.contains('is-found')).map((segment) => segment.textContent);
const toasts = () => [...root.querySelectorAll('.hud__toast')];
const hint = () => root.querySelector('.hud__hint');

describe('createHud', () => {
  it('numbers the segments 1 to 5 and gives each its team color', () => {
    expect(segments().map((segment) => segment.textContent)).toEqual(['1', '2', '3', '4', '5']);
    expect(segments()[1].style.getPropertyValue('--team-color')).toBe('#e0106a');
    expect(found()).toEqual([]);
  });

  it('fills the segments of the found pieces and labels them for screen readers', () => {
    hud.setFound([2, 4]);
    expect(found()).toEqual(['2', '4']);
    expect(root.querySelector('.hud__pieces').getAttribute('aria-label')).toBe('Pieces found: 2 of 5');
  });

  it('shows the score with thousands separators and labels it for screen readers', () => {
    const score = () => root.querySelector('.hud__score');
    expect(score().textContent).toBe('0');
    hud.setScore(1250);
    expect(score().textContent).toBe('1,250');
    expect(score().getAttribute('aria-label')).toBe('Score: 1,250');
  });

  it('gives the ring and chain toasts their own tones (Plan 4b)', () => {
    hud.showToast('+25 ring', 'ring');
    hud.showToast('+50 chain', 'chain');
    expect(toasts().map((toast) => [toast.textContent, toast.className])).toEqual([
      ['+25 ring', 'hud__toast hud__toast--ring'],
      ['+50 chain', 'hud__toast hud__toast--chain'],
    ]);
  });

  it('gives the quiz toast its own tone (Plan 4d)', () => {
    hud.showToast('+100 quiz', 'quiz');
    expect(toasts().map((toast) => [toast.textContent, toast.className])).toEqual([['+100 quiz', 'hud__toast hud__toast--quiz']]);
  });

  it('stacks toasts with their tone and removes each after toastMs', () => {
    hud.showToast('+50');
    vi.advanceTimersByTime(1000);
    hud.showToast('-25', 'loss');
    expect(toasts().map((toast) => toast.textContent)).toEqual(['+50', '-25']);
    expect(toasts()[0].classList.contains('hud__toast--gain')).toBe(true);
    expect(toasts()[1].classList.contains('hud__toast--loss')).toBe(true);
    vi.advanceTimersByTime(800);
    expect(toasts().map((toast) => toast.textContent)).toEqual(['-25']);
    vi.advanceTimersByTime(1000);
    expect(toasts()).toHaveLength(0);
  });

  it('keeps at most maxToasts, dropping the oldest', () => {
    for (const text of ['+50', '+50', '-25', '+1,000 Team 1']) hud.showToast(text);
    expect(toasts().map((toast) => toast.textContent)).toEqual(['+50', '-25', '+1,000 Team 1']);
  });

  it('hides the controls hint after hintSeconds', () => {
    hud.startHintTimer();
    expect(hint().textContent).toBe('W/S forward and back');
    expect(hint().classList.contains('is-hidden')).toBe(false);
    vi.advanceTimersByTime(20000);
    expect(hint().classList.contains('is-hidden')).toBe(true);
  });

  it('toggles the hint, and a manual toggle cancels the auto-hide', () => {
    hud.startHintTimer();
    hud.toggleHint();
    expect(hint().classList.contains('is-hidden')).toBe(true);
    hud.toggleHint();
    expect(hint().classList.contains('is-hidden')).toBe(false);
    vi.advanceTimersByTime(20000);
    expect(hint().classList.contains('is-hidden')).toBe(false);
  });

  it('shows the Bonus dive tag beside the score only during a bonus dive (Plan 4c)', () => {
    const tag = root.querySelector('.hud__bonus');
    expect(tag.hidden).toBe(true);
    expect(tag.textContent).toBe('Bonus dive');
    expect(tag.closest('.hud__score-row').querySelector('.hud__score')).not.toBeNull();
    hud.setBonus(true);
    expect(tag.hidden).toBe(false);
    hud.setBonus(false);
    expect(tag.hidden).toBe(true);
  });

  it('shows no egg counter without eggs', () => {
    expect(root.querySelector('.hud__eggs').hidden).toBe(true);
  });

  it('counts the Golden Eggs next to the segments, with an egg icon and a screen-reader label', () => {
    hud.dispose();
    hud = createHud(root, { pieces: PIECES, eggs: 2, hintText: 'x', hintSeconds: 20, toastMs: 1800, maxToasts: 3 });
    const eggs = root.querySelector('.hud__eggs');
    expect(eggs.hidden).toBe(false);
    expect(eggs.querySelector('svg')).not.toBeNull();
    expect(eggs.textContent).toBe('eggs 0/2');
    hud.setEggs(1);
    expect(eggs.textContent).toBe('eggs 1/2');
    expect(eggs.getAttribute('aria-label')).toBe('Golden Eggs found: 1 of 2');
    expect(eggs.classList.contains('has-found')).toBe(true);
  });

  it('has no Bridge console and no lifted hint without `bridge` (Plan 4f)', () => {
    expect(root.querySelector('.bridge')).toBeNull();
    expect(hud.setHintLifted).toBeUndefined();
    expect(() => {
      hud.setBridge({ state: 'guest' });
      hud.setSonar({ position: { x: 0, y: 0, z: 0 }, yaw: 0 }, 1);
      hud.setComms(null);
    }).not.toThrow();
  });

  it('mounts the Bridge console inside itself with `bridge`, feeds it the found pieces, the sub and the comms, and folds it with H (Plan 4f)', () => {
    hud.dispose();
    const pieces = PIECES.map((piece, index) => ({ ...piece, position: { x: index * 10, y: 2, z: -30 } }));
    const sonar = { rangeUnits: 60, refreshMs: 100, sweepSec: 4, pingSec: 1.8, flashMs: 400 };
    hud = createHud(root, { pieces, hintText: 'x', hintSeconds: 20, toastMs: 1800, maxToasts: 3, bridge: { sonar, reducedMotion: true } });
    const console = root.querySelector('.hud .bridge--dive');
    expect(console).not.toBeNull();
    expect(root.querySelector('.sonar__blip[data-piece="2"]').style.getPropertyValue('--blip-color')).toBe('#e0106a');
    hud.setBridge({ state: 'guest', status: 'guest', player: null, team: null, detail: null });
    expect(console.querySelector('.bridge__name').textContent).toBe('GUEST DIVER');
    hud.setFound([1, 3]);
    expect(console.querySelector('.bridge__count').textContent).toBe('2 / 5');
    hud.setSonar({ position: { x: 0, y: 3, z: 0 }, yaw: 0 }, 1);
    // Piece 2 is ahead of the sub and still missing, so its blip moves up the dial.
    expect(parseFloat(root.querySelector('.sonar__blip[data-piece="2"]').style.top)).toBeLessThan(50);
    hud.setComms({ kind: 'guest' });
    expect(console.querySelector('.bridge__comms').textContent).toBe('COMMS › Log in after this dive to save it');
    hud.toggleHint();
    expect(hint().classList.contains('is-hidden')).toBe(true);
    expect(console.classList.contains('is-collapsed')).toBe(true);
    hud.toggleHint();
    expect(console.classList.contains('is-collapsed')).toBe(false);
    hud.setVisible(false);
    expect(root.querySelector('.hud').classList.contains('is-hidden')).toBe(true);
    expect(console.closest('.hud')).not.toBeNull();
  });

  it('folds the console on its own state, so H after the hint auto-hides still folds it, and a new dive starts unfolded (Plan 4f)', () => {
    hud.dispose();
    const pieces = PIECES.map((piece, index) => ({ ...piece, position: { x: index * 10, y: 2, z: -30 } }));
    const sonar = { rangeUnits: 60, refreshMs: 100, sweepSec: 4, pingSec: 1.8, flashMs: 400 };
    hud = createHud(root, { pieces, hintText: 'x', hintSeconds: 20, toastMs: 1800, maxToasts: 3, bridge: { sonar, reducedMotion: true } });
    const console = root.querySelector('.hud .bridge--dive');
    hud.startHintTimer();
    vi.advanceTimersByTime(20000);
    expect(hint().classList.contains('is-hidden')).toBe(true);
    hud.toggleHint();
    expect(console.classList.contains('is-collapsed')).toBe(true);
    expect(hint().classList.contains('is-hidden')).toBe(true);
    hud.toggleHint();
    expect(console.classList.contains('is-collapsed')).toBe(false);
    expect(hint().classList.contains('is-hidden')).toBe(false);
    hud.toggleHint();
    hud.startHintTimer();
    expect(console.classList.contains('is-collapsed')).toBe(false);
    expect(hint().classList.contains('is-hidden')).toBe(false);
  });

  it('hides and shows itself (hidden behind the title screen)', () => {
    hud.setVisible(false);
    expect(root.querySelector('.hud').classList.contains('is-hidden')).toBe(true);
    hud.setVisible(true);
    expect(root.querySelector('.hud').classList.contains('is-hidden')).toBe(false);
  });

  it('fades in over the asked time when it comes back (the intro ending), and shows at once otherwise', () => {
    const element = root.querySelector('.hud');
    hud.setVisible(false);
    hud.setVisible(true, 300);
    expect(element.classList.contains('is-hidden')).toBe(false);
    expect(element.style.getPropertyValue('--hud-fade-ms')).toBe('300ms');
    hud.setVisible(false);
    hud.setVisible(true);
    expect(element.style.getPropertyValue('--hud-fade-ms')).toBe('0ms');
  });

  it('removes itself on dispose', () => {
    hud.dispose();
    expect(root.querySelector('.hud')).toBeNull();
    hud = { dispose() {} };
  });

  it('shows the scoreboard tag under the score only while there is one', () => {
    const tag = root.querySelector('.hud__net');
    expect(tag.hidden).toBe(true);
    expect(tag.getAttribute('role')).toBe('status');
    hud.setNetStatus('scoreboard offline · practice run');
    expect(tag.hidden).toBe(false);
    expect(tag.textContent).toBe('scoreboard offline · practice run');
    hud.setNetStatus(null);
    expect(tag.hidden).toBe(true);
    expect(tag.textContent).toBe('');
  });
});

describe('createHud, a language change', () => {
  afterEach(() => setLanguage('en'));

  it('redraws the words and keeps the score, the pieces and the eggs', () => {
    hud.dispose();
    hud = createHud(root, { pieces: PIECES, eggs: 2, hintText: CONTROLS_LINE, hintSeconds: 20, toastMs: 1800, maxToasts: 3 });
    hud.setScore(6450);
    hud.setFound([1, 3]);
    hud.setEggs(1);
    setLanguage('es');
    hud.relabel(CONTROLS_LINE);
    expect(hint().textContent).toBe(DICTIONARIES.es.controlsLine);
    expect(root.querySelector('.hud__score').textContent).toBe('6.450');
    expect(root.querySelector('.hud__score').getAttribute('aria-label')).toBe(scoreLabel(6450));
    expect(root.querySelector('.hud__pieces').getAttribute('aria-label')).toBe(piecesFoundLabel(2, 5));
    expect(found()).toEqual(['1', '3']);
    expect(root.querySelector('.hud__eggs-text').textContent).toBe(eggsCounter(1, 2));
    expect(root.querySelector('.hud__bonus').textContent).toBe(END_CARD.bonusTag);
    expect(END_CARD.bonusTag).toBe(DICTIONARIES.es['end.bonusTag']);
  });
});
