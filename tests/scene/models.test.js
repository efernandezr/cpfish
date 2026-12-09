import { describe, it, expect } from 'vitest';
import fs from 'node:fs';
import path from 'node:path';
import { config } from '../../shared/config.js';

const PUBLIC_DIR = path.resolve(process.cwd(), 'public');
const MAX_SIZE = 300 * 1024;

describe('config.models assets', () => {
  it('every model url points to a file under public/ smaller than 300 KB', () => {
    for (const [key, spec] of Object.entries(config.models)) {
      expect(spec.url.startsWith('/models/')).toBe(true);
      const filePath = path.join(PUBLIC_DIR, spec.url);
      expect(fs.existsSync(filePath), `${key}: expected a file at ${filePath}`).toBe(true);
      const { size } = fs.statSync(filePath);
      expect(size).toBeLessThan(MAX_SIZE);
    }
  });
});

describe('public/credits.txt', () => {
  it('names the Farm Buildings Bundle by Quaternius and its CC0 license', () => {
    const text = fs.readFileSync(path.join(PUBLIC_DIR, 'credits.txt'), 'utf8');
    expect(text).toMatch(/Farm Buildings Bundle/);
    expect(text).toMatch(/Quaternius/);
    expect(text).toMatch(/CC0/);
  });
});
