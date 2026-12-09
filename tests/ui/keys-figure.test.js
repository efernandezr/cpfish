// @vitest-environment jsdom
import { describe, it, expect } from 'vitest';
import { createKeysFigure } from '../../src/ui/keys-figure.js';
import { CONTROLS_KEYS, CONTROLS_FIGURE_LABEL } from '../../src/ui/copy.js';

describe('createKeysFigure', () => {
  const figure = createKeysFigure(CONTROLS_KEYS, CONTROLS_FIGURE_LABEL);

  it('is one inline SVG picture with a label for screen readers', () => {
    expect(figure.tagName.toLowerCase()).toBe('svg');
    expect(figure.getAttribute('role')).toBe('img');
    expect(figure.getAttribute('aria-label')).toBe(CONTROLS_FIGURE_LABEL);
    expect(figure.querySelector('image')).toBeNull();
  });

  it('draws one keycap per key in the model, each showing its key', () => {
    const keys = CONTROLS_KEYS.flatMap((group) => group.keys);
    const caps = [...figure.querySelectorAll('.keys-figure__key')];
    expect(caps.map((cap) => cap.dataset.key)).toEqual(keys);
    for (const cap of caps) expect(cap.querySelector('text').textContent).toBe(cap.dataset.key);
  });

  it('labels every group once and draws the mouse for drag to look', () => {
    const labels = [...figure.querySelectorAll('.keys-figure__label')].map((text) => text.textContent);
    expect(labels).toEqual(CONTROLS_KEYS.map((group) => group.label));
    expect(figure.querySelectorAll('.keys-figure__mouse')).toHaveLength(1);
  });

  it('keeps every keycap inside the picture and no two keycaps overlapping', () => {
    const [, , width, height] = figure.getAttribute('viewBox').split(' ').map(Number);
    const boxes = [...figure.querySelectorAll('.keys-figure__cap')].map((rect) => {
      const [x, y, w, h] = ['x', 'y', 'width', 'height'].map((name) => Number(rect.getAttribute(name)));
      return { x, y, w, h };
    });
    for (const box of boxes) {
      expect(box.x).toBeGreaterThanOrEqual(0);
      expect(box.y).toBeGreaterThanOrEqual(0);
      expect(box.x + box.w).toBeLessThanOrEqual(width);
      expect(box.y + box.h).toBeLessThanOrEqual(height);
    }
    boxes.forEach((a, i) =>
      boxes.slice(i + 1).forEach((b) => {
        const apart = a.x + a.w <= b.x || b.x + b.w <= a.x || a.y + a.h <= b.y || b.y + b.h <= a.y;
        expect(apart).toBe(true);
      }),
    );
  });

  it('refuses a group it has no place for', () => {
    expect(() => createKeysFigure([{ id: 'dance', keys: ['X'], label: 'Dance' }], 'x')).toThrow(/dance/);
  });
});
