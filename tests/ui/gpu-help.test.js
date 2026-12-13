// @vitest-environment jsdom
import { describe, it, expect, beforeEach, afterEach } from 'vitest';
import { showGpuHelp, showSoftwareBanner, relabelSoftwareBanner } from '../../src/ui/gpu-help.js';
import { setLanguage, DICTIONARIES } from '../../src/ui/lang/index.js';
import { createDebugOverlay } from '../../src/ui/debug-overlay.js';
import { GPU_COPY } from '../../src/ui/copy.js';

let root;

beforeEach(() => {
  root = document.createElement('div');
  document.body.append(root);
});

afterEach(() => {
  root.remove();
  setLanguage('en');
});

describe('gpu help', () => {
  it('explains how to turn on acceleration in Chrome and Edge', () => {
    showGpuHelp(root);
    const text = root.textContent;
    expect(root.querySelector('h1').textContent).toBe(GPU_COPY.title);
    expect(text).toContain(GPU_COPY.chrome);
    expect(text).toContain(GPU_COPY.edge);
  });

  it('shows a dismissible banner for software rendering', () => {
    showSoftwareBanner(root);
    expect(root.textContent).toContain(GPU_COPY.softwareBanner);
    root.querySelector('.gpu-banner button').click();
    expect(root.querySelector('.gpu-banner')).toBeNull();
  });

  it('the banner redraws its words in a new language', () => {
    const banner = showSoftwareBanner(root);
    setLanguage('es');
    relabelSoftwareBanner(banner);
    expect(banner.querySelector('span').textContent).toBe(DICTIONARIES.es['gpu.softwareBanner']);
    expect(banner.querySelector('button').textContent).toBe(DICTIONARIES.es['gpu.dismiss']);
    expect(root.contains(banner)).toBe(true);
  });
});

describe('createDebugOverlay', () => {
  it('shows the rounded frame rate and the renderer name', () => {
    const overlay = createDebugOverlay(root, 'Intel Iris Xe');
    overlay.show(59.6);
    expect(root.querySelector('.debug-overlay').textContent).toBe('60 fps\nIntel Iris Xe');
  });

  it('adds draw calls and triangles when counts are given', () => {
    const overlay = createDebugOverlay(root, 'Intel Iris Xe');
    overlay.show(60, { calls: 93, triangles: 155140 });
    expect(root.querySelector('.debug-overlay').textContent).toBe('60 fps · 93 calls · 155k tris\nIntel Iris Xe');
  });
});
