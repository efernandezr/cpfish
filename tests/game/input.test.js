// @vitest-environment jsdom
import { describe, it, expect, vi, afterEach } from 'vitest';
import { axesFrom, createInput } from '../../src/game/input.js';

const press = (code, init = {}) => window.dispatchEvent(new KeyboardEvent('keydown', { code, ...init }));
const release = (code) => window.dispatchEvent(new KeyboardEvent('keyup', { code }));

let input;
afterEach(() => {
  input?.dispose();
  input = undefined;
});

describe('axesFrom', () => {
  it('maps forward from ArrowUp and back from ArrowDown', () => {
    expect(axesFrom(new Set(['ArrowUp'])).forward).toBe(1);
    expect(axesFrom(new Set(['ArrowDown'])).forward).toBe(-1);
    expect(axesFrom(new Set(['ArrowUp'])).vertical).toBe(0);
  });

  it('turns left from KeyA or ArrowLeft, right from KeyD or ArrowRight', () => {
    expect(axesFrom(new Set(['KeyA'])).turn).toBe(1);
    expect(axesFrom(new Set(['ArrowLeft'])).turn).toBe(1);
    expect(axesFrom(new Set(['KeyD'])).turn).toBe(-1);
    expect(axesFrom(new Set(['ArrowRight'])).turn).toBe(-1);
  });

  it('rises from KeyW, dives from KeyS', () => {
    expect(axesFrom(new Set(['KeyW'])).vertical).toBe(1);
    expect(axesFrom(new Set(['KeyS'])).vertical).toBe(-1);
    expect(axesFrom(new Set(['KeyW'])).forward).toBe(0);
  });

  it('gives vertical 0 for Space and Shift, which no longer move the sub', () => {
    expect(axesFrom(new Set(['Space'])).vertical).toBe(0);
    expect(axesFrom(new Set(['ShiftLeft'])).vertical).toBe(0);
    expect(axesFrom(new Set(['ShiftRight'])).vertical).toBe(0);
  });

  it('fires while Space is held, the only fire key', () => {
    expect(axesFrom(new Set()).fire).toBe(false);
    expect(axesFrom(new Set(['Space'])).fire).toBe(true);
    expect(axesFrom(new Set(['KeyF'])).fire).toBe(false);
  });

  it('cancels opposite keys, including a letter against an arrow', () => {
    expect(axesFrom(new Set(['ArrowUp', 'ArrowDown'])).forward).toBe(0);
    expect(axesFrom(new Set(['KeyA', 'KeyD'])).turn).toBe(0);
    expect(axesFrom(new Set(['ArrowLeft', 'ArrowRight'])).turn).toBe(0);
    expect(axesFrom(new Set(['KeyA', 'ArrowRight'])).turn).toBe(0);
    expect(axesFrom(new Set(['KeyW', 'KeyS'])).vertical).toBe(0);
  });
});

describe('createInput', () => {
  it('tracks held keys', () => {
    input = createInput(window, document.createElement('canvas'));
    press('ArrowUp');
    expect(input.axes().forward).toBe(1);
    release('ArrowUp');
    expect(input.axes().forward).toBe(0);
  });

  it('drops held keys when the window loses focus', () => {
    input = createInput(window, document.createElement('canvas'));
    press('ArrowUp');
    window.dispatchEvent(new Event('blur'));
    expect(input.axes().forward).toBe(0);
  });

  it('fires a press handler once per press, not on key repeat', () => {
    input = createInput(window, document.createElement('canvas'));
    const onEscape = vi.fn();
    input.onPress('Escape', onEscape);
    press('Escape');
    press('Escape', { repeat: true });
    expect(onEscape).toHaveBeenCalledTimes(1);
  });

  it('ignores keys typed into a form field', () => {
    input = createInput(window, document.createElement('canvas'));
    const field = document.createElement('input');
    document.body.append(field);
    field.dispatchEvent(new KeyboardEvent('keydown', { code: 'ArrowUp', bubbles: true }));
    expect(input.axes().forward).toBe(0);
    field.remove();
  });

  it('accumulates drag distance, both axes, and resets it when read', () => {
    const canvas = document.createElement('canvas');
    input = createInput(window, canvas);
    canvas.dispatchEvent(new MouseEvent('pointerdown', { clientX: 100, clientY: 50 }));
    window.dispatchEvent(new MouseEvent('pointermove', { clientX: 130, clientY: 20 }));
    expect(input.takeDrag()).toEqual({ active: true, deltaX: 30, deltaY: -30 });
    expect(input.takeDrag()).toEqual({ active: true, deltaX: 0, deltaY: 0 });
    window.dispatchEvent(new MouseEvent('pointerup'));
    expect(input.takeDrag().active).toBe(false);
  });

  it('clear() drops held keys and the drag', () => {
    const canvas = document.createElement('canvas');
    input = createInput(window, canvas);
    press('ArrowUp');
    canvas.dispatchEvent(new MouseEvent('pointerdown', { clientX: 0, clientY: 0 }));
    input.clear();
    expect(input.axes().forward).toBe(0);
    expect(input.takeDrag()).toEqual({ active: false, deltaX: 0, deltaY: 0 });
  });

  it('calls preventDefault for Space and the four arrows while enabled, not for KeyW', () => {
    input = createInput(window, document.createElement('canvas'));
    input.setEnabled(true);
    for (const code of ['Space', 'ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight']) {
      const event = new KeyboardEvent('keydown', { code, cancelable: true });
      window.dispatchEvent(event);
      expect(event.defaultPrevented).toBe(true);
    }
    const letterEvent = new KeyboardEvent('keydown', { code: 'KeyW', cancelable: true });
    window.dispatchEvent(letterEvent);
    expect(letterEvent.defaultPrevented).toBe(false);
  });

  it('does not call preventDefault or record a held key while disabled, but still fires onPress handlers', () => {
    input = createInput(window, document.createElement('canvas'));
    input.setEnabled(false);
    const onEscape = vi.fn();
    input.onPress('Escape', onEscape);
    const spaceEvent = new KeyboardEvent('keydown', { code: 'Space', cancelable: true });
    window.dispatchEvent(spaceEvent);
    expect(spaceEvent.defaultPrevented).toBe(false);
    expect(input.axes().vertical).toBe(0);
    press('Escape');
    expect(onEscape).toHaveBeenCalledTimes(1);
  });

  it('drops a key held when the tank freezes, whether it is released or pressed again while frozen', () => {
    input = createInput(window, document.createElement('canvas'));
    input.setEnabled(true);
    press('KeyW');
    expect(input.axes().vertical).toBe(1);
    input.setEnabled(false);
    release('KeyW');
    input.setEnabled(true);
    expect(input.axes().vertical).toBe(0);

    input.setEnabled(true);
    press('KeyS');
    expect(input.axes().vertical).toBe(-1);
    input.setEnabled(false);
    press('KeyS');
    input.setEnabled(true);
    expect(input.axes().vertical).toBe(0);
  });
});
