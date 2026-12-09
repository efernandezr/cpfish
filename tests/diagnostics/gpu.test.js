import { describe, it, expect } from 'vitest';
import { detectGpu } from '../../src/diagnostics/gpu.js';

const UNMASKED_RENDERER_WEBGL = 0x9246;

function fakeGl(renderer) {
  return {
    RENDERER: 0x1f01,
    getExtension(name) {
      if (name === 'WEBGL_debug_renderer_info') return { UNMASKED_RENDERER_WEBGL };
      if (name === 'WEBGL_lose_context') return { loseContext() {} };
      return null;
    },
    getParameter(parameter) {
      return parameter === UNMASKED_RENDERER_WEBGL ? renderer : 'WebKit WebGL';
    },
  };
}

function fakeDoc(context) {
  return {
    createElement: () => ({ getContext: (type) => (type === 'webgl2' ? context : null) }),
  };
}

describe('detectGpu', () => {
  it('reports a browser without WebGL2', () => {
    expect(detectGpu(fakeDoc(null))).toEqual({ webgl2: false, software: false, renderer: '' });
  });

  it('accepts an Intel laptop chip', () => {
    const renderer = 'ANGLE (Intel, Intel(R) Iris(R) Xe Graphics Direct3D11 vs_5_0 ps_5_0, D3D11)';
    expect(detectGpu(fakeDoc(fakeGl(renderer)))).toEqual({ webgl2: true, software: false, renderer });
  });

  it('flags SwiftShader as software rendering', () => {
    const renderer = 'ANGLE (Google, Vulkan 1.3.0 (SwiftShader Device (Subzero)), SwiftShader driver)';
    expect(detectGpu(fakeDoc(fakeGl(renderer))).software).toBe(true);
  });

  it('flags the Microsoft Basic Render Driver as software rendering', () => {
    const renderer = 'ANGLE (Microsoft, Microsoft Basic Render Driver Direct3D11 vs_5_0 ps_5_0, D3D11)';
    expect(detectGpu(fakeDoc(fakeGl(renderer))).software).toBe(true);
  });
});
