import { describe, it, expect } from 'vitest';
import { TITLE_ITEMS, titleItems, createTitleMenu, moveCursor, pointAt, selectedItem, titleMenuKey } from '../../src/game/title-menu.js';

// A menu with a disabled item, for the skipping rules (the title's own items are all live since
// Plan 3).
const WITH_DISABLED = [
  { id: 'start', enabled: true },
  { id: 'howto', enabled: true },
  { id: 'leaderboard', enabled: false },
];

describe('title menu', () => {
  it('lists Start, How to play, Leaderboard and Share, all live, and starts on Start', () => {
    expect(TITLE_ITEMS.map((item) => [item.id, item.enabled])).toEqual([
      ['start', true],
      ['howto', true],
      ['leaderboard', true],
      ['share', true],
    ]);
    expect(selectedItem(createTitleMenu())).toBe('start');
  });

  it('moves forward to How to play, Leaderboard and Share, then wraps to Start', () => {
    const howto = moveCursor(createTitleMenu(), 1);
    expect(selectedItem(howto)).toBe('howto');
    expect(selectedItem(moveCursor(howto, 1))).toBe('leaderboard');
    expect(selectedItem(moveCursor(moveCursor(howto, 1), 1))).toBe('share');
    expect(selectedItem(moveCursor(moveCursor(moveCursor(howto, 1), 1), 1))).toBe('start');
  });

  it('wraps back from Start to Share', () => {
    expect(selectedItem(moveCursor(createTitleMenu(), -1))).toBe('share');
  });

  it('greys Start outside the open window and starts the cursor on How to play (Plan 4)', () => {
    const closed = createTitleMenu(titleItems({ startEnabled: false }));
    expect(closed.items.map((item) => item.enabled)).toEqual([false, true, true, true]);
    expect(selectedItem(closed)).toBe('howto');
    expect(selectedItem(moveCursor(closed, -1))).toBe('share');
    expect(titleItems()).toBe(TITLE_ITEMS);
  });

  it('skips a disabled item and wraps back to Start going forward', () => {
    const menu = moveCursor(moveCursor(createTitleMenu(WITH_DISABLED), 1), 1);
    expect(selectedItem(menu)).toBe('start');
  });

  it('wraps back from Start past a disabled item', () => {
    expect(selectedItem(moveCursor(createTitleMenu(WITH_DISABLED), -1))).toBe('howto');
  });

  it('returns the same menu when there is nowhere else to go', () => {
    const single = createTitleMenu([{ id: 'start', enabled: true }, { id: 'leaderboard', enabled: false }]);
    expect(moveCursor(single, 1)).toBe(single);
  });

  it('maps right and D (and down, S) forward along the bar, left and A (and up, W) back (Plan 4i)', () => {
    const start = createTitleMenu();
    for (const code of ['ArrowRight', 'KeyD', 'ArrowDown', 'KeyS']) expect(selectedItem(titleMenuKey(start, code).menu)).toBe('howto');
    for (const code of ['ArrowLeft', 'KeyA', 'ArrowUp', 'KeyW']) expect(selectedItem(titleMenuKey(start, code).menu)).toBe('share');
    expect(titleMenuKey(start, 'ArrowRight').choice).toBeNull();
  });

  it('chooses the current item with Enter, NumpadEnter or Space', () => {
    const howto = moveCursor(createTitleMenu(), 1);
    for (const code of ['Enter', 'NumpadEnter', 'Space']) {
      const result = titleMenuKey(howto, code);
      expect(result.choice).toBe('howto');
      expect(result.menu).toBe(howto);
    }
  });

  it('ignores other keys', () => {
    const menu = createTitleMenu();
    expect(titleMenuKey(menu, 'KeyQ')).toEqual({ menu, choice: null });
  });

  it('follows the pointer onto enabled items and ignores disabled or unknown ones', () => {
    const menu = createTitleMenu(WITH_DISABLED);
    expect(selectedItem(pointAt(menu, 'howto'))).toBe('howto');
    expect(pointAt(menu, 'leaderboard')).toBe(menu);
    expect(pointAt(menu, 'credits')).toBe(menu);
    expect(pointAt(menu, 'start')).toBe(menu);
  });

  it('never mutates the menu', () => {
    const menu = createTitleMenu();
    moveCursor(menu, 1);
    pointAt(menu, 'howto');
    titleMenuKey(menu, 'ArrowRight');
    expect(menu.cursor).toBe(0);
  });
});
