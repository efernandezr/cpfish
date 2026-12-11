// The favicon is the yellow sub (Enrique, 2026-12-11). Every page links the same three files, and
// each file exists in public/ at the size the link promises.
import { describe, it, expect } from 'vitest';
import { readFileSync, existsSync } from 'node:fs';

const pngSize = (path) => {
  const b = readFileSync(path);
  return [b.readUInt32BE(16), b.readUInt32BE(20)];
};

describe('the favicon', () => {
  for (const page of ['index.html', 'admin.html', 'team.html']) {
    it(`${page} links the SVG, the 32 pixel PNG and the touch icon`, () => {
      const html = readFileSync(page, 'utf8');
      expect(html).toContain('<link rel="icon" href="/favicon.svg" type="image/svg+xml" />');
      expect(html).toContain('<link rel="icon" href="/favicon-32.png" type="image/png" sizes="32x32" />');
      expect(html).toContain('<link rel="apple-touch-icon" href="/apple-touch-icon.png" />');
    });
  }

  it('the files exist at the promised sizes', () => {
    expect(readFileSync('public/favicon.svg', 'utf8')).toMatch(/^<svg[^>]*viewBox="0 0 64 64"/);
    expect(pngSize('public/favicon-32.png')).toEqual([32, 32]);
    expect(pngSize('public/apple-touch-icon.png')).toEqual([180, 180]);
    expect(existsSync('public/favicon.ico')).toBe(false);
  });
});
