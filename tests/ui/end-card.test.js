// @vitest-environment jsdom
import { describe, it, expect, beforeEach, afterEach, vi } from 'vitest';
import { showEndCard } from '../../src/ui/end-card.js';
import { endCard, endStatusView, END_CARD, SHARE_COPY } from '../../src/ui/copy.js';

let root;

beforeEach(() => {
  vi.useFakeTimers();
  root = document.createElement('div');
  document.body.append(root);
});

afterEach(() => {
  root.remove();
  vi.useRealTimers();
});

const SCORING = { video: 1000, pestHit: 50, pestTouch: -25, goldenEgg: 250, ring: 25, chainRing: 50, quizCorrect: 100 };
const COUNTS = { videos: 5, pestHits: 27, pestTouches: 6, eggs: 1, rings: 0, chainRings: 0 };
const PIECES = [1, 2, 3, 4, 5].map((id) => ({ id, color: 0x10c0c8 }));
const LOGOS = [
  { src: '/brand/syngenta.png', alt: 'Syngenta' },
  { src: '/brand/gdm.png', alt: 'GDM' },
];
const model = (counts = COUNTS, extra = {}) => ({ ...endCard(counts, 6450, SCORING), pieces: PIECES, logos: LOGOS, ...extra });
const show = (extra = {}, options = {}) => showEndCard(root, model(COUNTS, extra), { reducedMotion: true, ...options });
const texts = (selector) => [...root.querySelectorAll(selector)].map((el) => el.textContent);

describe('showEndCard', () => {
  it('lays out the pill, the title, five tilted piece tiles in their colors, the score, the cells, the buttons and the marks', () => {
    show();
    expect(root.querySelector('.end__badge').textContent).toBe('Dive complete');
    expect(root.querySelector('.end__title').textContent).toBe('All 5 pieces found!');
    expect(root.querySelector('[role="dialog"]').getAttribute('aria-labelledby')).toBe(root.querySelector('.end__title').id);
    const tiles = [...root.querySelectorAll('.end__piece')];
    expect(tiles.map((tile) => tile.textContent)).toEqual(['1', '2', '3', '4', '5']);
    expect(tiles.map((tile) => tile.dataset.tilt)).toEqual(['0', '1', '2', '3', '4']);
    expect(tiles[0].style.getPropertyValue('--tile-color')).toBe('#10c0c8');
    expect(root.querySelector('.end__pieces').getAttribute('aria-label')).toBe('Pieces found: 5 of 5');
    expect(root.querySelector('.end__score').textContent).toBe('6,450');
    expect(root.querySelector('.end__score').getAttribute('aria-label')).toBe('Score: 6,450');
    expect(texts('.end__cell-value')).toEqual(['+5,000', '+250', '+1,350', '-150']);
    expect(texts('.end__cell-label')).toEqual(['5 videos watched', '1 Golden Egg', '27 pests hit', '6 pest touches']);
    expect(root.querySelector('.end__cells').style.getPropertyValue('--cells')).toBe('4');
    expect(root.querySelector('.end__hint').textContent).toBe(END_CARD.keepHint);
    expect([...root.querySelectorAll('.end__logo')].map((img) => img.getAttribute('alt'))).toEqual(['Syngenta', 'GDM']);
  });

  it('adds the rings cell only when the dive passed a ring, with the chain bonus in its points', () => {
    show();
    expect(root.querySelector('[data-cell="rings"]')).toBeNull();
    root.innerHTML = '';
    showEndCard(root, model({ ...COUNTS, rings: 12, chainRings: 5 }), { reducedMotion: true });
    const rings = root.querySelector('[data-cell="rings"]');
    expect(rings.querySelector('.end__cell-value').textContent).toBe('+425');
    expect(rings.querySelector('.end__cell-label').textContent).toBe('12 rings, 5 chained');
    expect(texts('.end__cell-label')[2]).toBe('12 rings, 5 chained');
    expect(root.querySelector('.end__cells').style.getPropertyValue('--cells')).toBe('5');
  });

  it('adds the Quiz cell only with a right answer, in its own tone, between the rings and the pests (Plan 4d)', () => {
    show();
    expect(root.querySelector('[data-cell="quiz"]')).toBeNull();
    root.innerHTML = '';
    showEndCard(root, model({ ...COUNTS, rings: 2, chainRings: 0, quizCorrect: 2 }), { reducedMotion: true });
    const quiz = root.querySelector('[data-cell="quiz"]');
    expect(quiz.className).toBe('end__cell end__cell--quiz');
    expect(quiz.querySelector('.end__cell-value').textContent).toBe('+200');
    expect(quiz.querySelector('.end__cell-label').textContent).toBe('2 right answers');
    expect([...root.querySelectorAll('.end__cell')].map((cell) => cell.dataset.cell)).toEqual(['videos', 'eggs', 'rings', 'quiz', 'pestHits', 'pestTouches']);
    expect(root.querySelector('.end__cells').style.getPropertyValue('--cells')).toBe('6');
  });

  it('puts Keep diving first and focused, Play again second, then the three text buttons in tab order', () => {
    show();
    const ids = [...root.querySelectorAll('button')].map((button) => button.dataset.id);
    expect(ids).toEqual(['keep', 'again', 'share', 'leaderboard', 'menu']);
    expect(document.activeElement).toBe(root.querySelector('[data-id="keep"]'));
    expect(root.querySelector('[data-id="keep"]').className).toContain('end__button--primary');
    expect(root.querySelector('[data-id="again"]').className).toContain('end__button--secondary');
    expect(root.querySelector('[data-id="share"]').className).toBe('end__link');
  });

  it('resolves the chosen id and removes the screen; Escape means Keep diving', async () => {
    const first = show();
    root.querySelector('[data-id="again"]').click();
    await expect(first.choice).resolves.toBe('again');
    expect(root.querySelector('.end')).toBeNull();
    const second = show();
    document.dispatchEvent(new KeyboardEvent('keydown', { code: 'Escape' }));
    await expect(second.choice).resolves.toBe('keep');
    expect(root.querySelector('.end')).toBeNull();
  });

  it('keeps the screen open on Share and calls onAction', () => {
    const onAction = vi.fn();
    show({}, { onAction });
    root.querySelector('[data-id="share"]').click();
    expect(onAction).toHaveBeenCalledWith('share');
    expect(root.querySelector('.end')).not.toBeNull();
  });

  it('renders each state of the status line, with the climb only above 0 and the team only when ranked', () => {
    const card = show();
    card.setStatus(endStatusView({ mode: 'online', pending: false, result: null, score: 6450 }));
    expect(root.querySelector('.end__status').textContent).toBe('Saving your score...');
    expect(root.querySelector('.end__status').classList.contains('is-muted')).toBe(true);
    const tile = document.createElement('span');
    tile.className = 'tile';
    card.setTeam(tile, 'Los Gauchos rank 4');
    expect(root.querySelector('.end__team')).toBeNull();
    card.setStatus(endStatusView({ mode: 'online', pending: false, result: { state: 'ranked', rank: 12, bestScore: 6450, previousRank: 18 }, score: 6450 }));
    expect(texts('.end__status > *')).toEqual(['New best', 'Rank 12', '▲ 6 places', 'Los Gauchos rank 4']);
    expect(root.querySelector('.end__pill')).not.toBeNull();
    expect(root.querySelector('.end__team .tile')).toBe(tile);
    card.setStatus(endStatusView({ mode: 'online', pending: false, result: { state: 'ranked', rank: 12, bestScore: 7100, previousRank: 12 }, score: 6450 }));
    expect(texts('.end__status > *')).toEqual(['Rank 12 · best 7,100', 'Los Gauchos rank 4']);
    expect(root.querySelector('.end__climb')).toBeNull();
    card.setStatus(endStatusView({ mode: 'online', pending: false, result: { state: 'ranked', rank: 12, bestScore: 6450, previousRank: 9 }, score: 6450 }));
    expect(root.querySelector('.end__climb')).toBeNull();
    card.setTeam(null);
    card.setStatus(endStatusView({ mode: 'online', pending: false, result: { state: 'ranked', rank: null, bestScore: 6450, previousRank: null }, score: 6450 }));
    expect(texts('.end__status > *')).toEqual(['Your best 6,450']);
    card.setStatus(endStatusView({ mode: 'practice', pending: false, result: null, score: 6450 }));
    expect(root.querySelector('.end__status').textContent).toBe('Practice dive, not on the board.');
    card.setStatus(endStatusView({ mode: 'online', pending: false, result: { state: 'flagged' }, score: 6450 }));
    expect(root.querySelector('.end__status').textContent).toBe('This run could not be ranked.');
  });

  it('turns Share score into Copied when the copy worked, and the card stays', () => {
    const card = show();
    card.showCopied(1800);
    const share = root.querySelector('[data-id="share"]');
    expect(share.querySelector('.copied-flash').textContent).toBe(SHARE_COPY.copied);
    expect(share.classList.contains('is-copied')).toBe(true);
    expect(root.querySelector('.end__share').hidden).toBe(true);
  });

  it('shows the Share fallback box only when asked', () => {
    const card = show();
    expect(root.querySelector('.end__share').hidden).toBe(true);
    card.showShareFallback('I scored 6,450 in Deep Harvest.');
    expect(root.querySelector('.end__share').hidden).toBe(false);
    expect(root.querySelector('.end__share').textContent).toBe('Copy did not work. Select the text below and copy it. I scored 6,450 in Deep Harvest.');
  });

  it('drops the confetti and shows the score at once under reduced motion; otherwise 70 pieces fall and the score counts up over 1.2 s', () => {
    show();
    expect(root.querySelectorAll('.end__confetti span')).toHaveLength(0);
    expect(root.querySelector('.end__score').textContent).toBe('6,450');
    root.innerHTML = '';
    showEndCard(root, model(), { reducedMotion: false });
    expect(root.querySelectorAll('.end__confetti span')).toHaveLength(70);
    expect(root.querySelector('.end__score').textContent).toBe('0');
    vi.advanceTimersByTime(600);
    const midway = Number(root.querySelector('.end__score').textContent.replace(',', ''));
    expect(midway).toBeGreaterThan(0);
    expect(midway).toBeLessThan(6450);
    vi.advanceTimersByTime(700);
    expect(root.querySelector('.end__score').textContent).toBe('6,450');
  });

  it('shows the known score at once on the second showing (countUp false) and the bonus title', () => {
    showEndCard(root, { ...model(COUNTS, { countUp: false }), title: 'Bonus dive done!' }, { reducedMotion: false });
    expect(root.querySelector('.end__score').textContent).toBe('6,450');
    expect(root.querySelector('.end__title').textContent).toBe('Bonus dive done!');
  });
});
