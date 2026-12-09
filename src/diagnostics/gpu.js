// Checks that WebGL2 exists and whether the browser draws with the graphics chip.
// A software renderer (SwiftShader, llvmpipe, Microsoft Basic Render Driver) means
// graphics acceleration is off, and the game will be slow.

const SOFTWARE = /swiftshader|llvmpipe|softpipe|software|basic render/i;

export function detectGpu(doc = document) {
  const canvas = doc.createElement('canvas');
  const gl = canvas.getContext('webgl2');
  if (!gl) return { webgl2: false, software: false, renderer: '' };
  const info = gl.getExtension('WEBGL_debug_renderer_info');
  const renderer = String(gl.getParameter(info ? info.UNMASKED_RENDERER_WEBGL : gl.RENDERER) ?? '');
  gl.getExtension('WEBGL_lose_context')?.loseContext();
  return { webgl2: true, software: SOFTWARE.test(renderer), renderer };
}
