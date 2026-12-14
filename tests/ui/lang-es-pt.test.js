// @vitest-environment jsdom
import { describe, it, expect, afterEach, vi } from 'vitest';
import es from '../../src/ui/lang/es.js';
import ptBR from '../../src/ui/lang/pt-BR.js';
import en from '../../src/ui/lang/en.js';

// copy.js reads the page's language once, when it loads: each case sets the address, then loads a
// fresh copy of the module graph.
async function copyAt(search) {
  vi.resetModules();
  window.history.replaceState({}, '', `/${search}`);
  return import('../../src/ui/copy.js');
}

afterEach(() => {
  window.history.replaceState({}, '', '/');
  vi.resetModules();
});

describe('copy.js in Spanish and Portuguese', () => {
  it('copy.js speaks Spanish under ?lang=es', async () => {
    const copy = await copyAt('?lang=es');
    expect(copy.TITLE_COPY.start).toBe(es['title.start']);
    expect(copy.TITLE_COPY.start).not.toBe(en['title.start']);
    expect(copy.formatScore(25600)).toBe('25.600');
    expect(copy.TITLE_COPY.name).toBe('Deep Harvest');
    expect(copy.QUIZ_COPY.inEnglish).toBe('Las preguntas están en inglés.');
  });

  it('copy.js speaks Portuguese (Brazil) under ?lang=pt-BR', async () => {
    const copy = await copyAt('?lang=pt-BR');
    expect(copy.TITLE_COPY.start).toBe(ptBR['title.start']);
    expect(copy.TITLE_COPY.start).not.toBe(en['title.start']);
    expect(copy.formatScore(25600)).toBe('25.600');
    expect(copy.TITLE_COPY.name).toBe('Deep Harvest');
    expect(copy.VIDEO_COPY.inEnglish).toBe('Vídeo em inglês.');
  });

  it('an unknown ?lang= keeps English', async () => {
    const copy = await copyAt('?lang=xx');
    expect(copy.TITLE_COPY.start).toBe(en['title.start']);
    expect(copy.formatScore(25600)).toBe('25,600');
    expect(copy.VIDEO_COPY.inEnglish).toBe('');
  });
});
