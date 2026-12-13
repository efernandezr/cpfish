import './styles.css';
import { config } from '../shared/config.js';
import { detectGpu } from './diagnostics/gpu.js';
import { createFpsMeter } from './diagnostics/fps.js';
import { showGpuHelp, showSoftwareBanner } from './ui/gpu-help.js';
import { createDebugOverlay } from './ui/debug-overlay.js';
import { CANVAS_LABEL, TITLE_COPY } from './ui/copy.js';
import { createGame } from './game/game.js';
import { seasonFromUrl, withSeason } from './game/season.js';
import { driveLoadingScreen } from './ui/loading-screen.js';
import { loadingAfter } from './game/loading.js';
import { browserSession, takeReloadFlag } from './net/session.js';
import { language } from './ui/lang/index.js';

function boot() {
  document.documentElement.lang = language;
  const canvas = document.getElementById('tank');
  const uiRoot = document.getElementById('ui');
  document.title = TITLE_COPY.name;
  canvas.setAttribute('aria-label', CANVAS_LABEL);
  const reducedMotion = window.matchMedia?.('(prefers-reduced-motion: reduce)')?.matches ?? false;
  // The loading screen is already painted from index.html; from here its bar moves.
  const loading = driveLoadingScreen(document.getElementById('loading'), loadingAfter(config.loading, takeReloadFlag(browserSession(), config.languages.reloadKey)), { reducedMotion });

  const gpu = detectGpu(document);
  if (!gpu.webgl2) {
    loading.dismiss();
    showGpuHelp(uiRoot);
    return;
  }
  if (gpu.software) showSoftwareBanner(uiRoot);

  // The season is applied to the shared config here, once; modules that import `config` read it
  // when they build their scenes, which is after this line.
  Object.assign(config, withSeason(config, seasonFromUrl(window.location.search, config.season)));

  const debug = new URLSearchParams(window.location.search).has('debug');
  const fps = createFpsMeter(config.debug.fpsWindowSec);
  const overlay = debug ? createDebugOverlay(uiRoot, gpu.renderer) : null;

  let game;
  try {
    game = createGame({ canvas, uiRoot, onFrame: (dt, counts) => overlay?.show(fps.sample(dt), counts) });
  } catch (error) {
    console.error('boot: createGame failed', error);
    loading.dismiss();
    showGpuHelp(uiRoot);
    return;
  }
  game.renderOnce();
  loading.markReady();
  // The tank runs behind the loading screen; the title screen opens as it fades.
  game.start({ titleAfter: loading.done });
}

boot();
