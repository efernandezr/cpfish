import * as THREE from 'three';

export function createRenderer(canvas, render) {
  const renderer = new THREE.WebGLRenderer({ canvas, antialias: true, powerPreference: 'high-performance' });
  renderer.setPixelRatio(pixelRatioFor('high', window.devicePixelRatio, render));
  renderer.shadowMap.enabled = false;
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.toneMappingExposure = render.exposure;
  return renderer;
}

// The pixel ratio for a detail level (Plan 4b spec 7): the screen's own, capped at
// render.maxPixelRatio, or at detail.lowPixelRatio in low detail.
export function pixelRatioFor(level, devicePixelRatio, render, detail) {
  return Math.min(devicePixelRatio || 1, level === 'low' ? detail.lowPixelRatio : render.maxPixelRatio);
}

// Applies a detail level to the renderer; three's setPixelRatio sizes the drawing buffer again at
// once, so no resize event is needed.
export function setRendererDetail(renderer, level, config, win = window) {
  renderer.setPixelRatio(pixelRatioFor(level, win.devicePixelRatio, config.render, config.detail));
}

export function fitToWindow(renderer, camera, win = window) {
  function resize() {
    const width = win.innerWidth;
    const height = win.innerHeight;
    renderer.setSize(width, height, false);
    camera.aspect = width / height;
    camera.updateProjectionMatrix();
  }
  resize();
  win.addEventListener('resize', resize);
  return () => win.removeEventListener('resize', resize);
}
