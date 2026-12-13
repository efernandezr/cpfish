import { describe, it, expect } from 'vitest';
import { pageOf } from '../../src/game/team-pages.js';

const rows = (n) => Array.from({ length: n }, (_, i) => i + 1);

describe('pageOf', () => {
  it('an empty list is one empty page', () => {
    expect(pageOf([], 1, 5)).toEqual({ rows: [], page: 1, pages: 1 });
  });
  it('an exact multiple makes full pages and no extra one', () => {
    expect(pageOf(rows(10), 2, 5)).toEqual({ rows: [6, 7, 8, 9, 10], page: 2, pages: 2 });
  });
  it('the last page can be short', () => {
    expect(pageOf(rows(12), 3, 5)).toEqual({ rows: [11, 12], page: 3, pages: 3 });
  });
  it('a page past the end clamps to the last, below one to the first', () => {
    expect(pageOf(rows(12), 9, 5).page).toBe(3);
    expect(pageOf(rows(12), 0, 5).page).toBe(1);
    expect(pageOf(rows(12), 'x', 5).page).toBe(1);
  });
});
