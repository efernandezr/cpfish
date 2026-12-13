// @vitest-environment node
import { afterEach, expect, it, vi } from 'vitest';

afterEach(() => {
  vi.unstubAllGlobals();
  vi.resetModules();
});

it('without a browser the language is English, whatever the machine locale says', async () => {
  vi.stubGlobal('navigator', { languages: ['es-ES'], language: 'es-ES' });
  vi.resetModules();
  const lang = await import('../../src/ui/lang/index.js');
  expect(lang.language).toBe('en');
  expect(lang.formatNumber(1000)).toBe('1,000');
});
