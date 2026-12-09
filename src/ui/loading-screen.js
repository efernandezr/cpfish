import { loadingProgress, loadingDone } from '../game/loading.js';

// Drives the loading screen (Task 15). Its markup and style are static in index.html, so the
// banner, the bar and the logos paint before the bundle runs; this module only moves the bar
// from loadingProgress, then fades the layer out and removes it. `done` resolves when the fade
// starts, so the title screen opens underneath while the banner fades away.
export function driveLoadingScreen(
  layer,
  loading,
  {
    now = () => performance.now() / 1000,
    frame = (fn) => requestAnimationFrame(fn),
    wait = (ms, fn) => setTimeout(fn, ms),
    reducedMotion = false,
  } = {},
) {
  const bar = layer.querySelector('.loading__bar');
  const fill = layer.querySelector('.loading__fill');
  let ready = false;
  let finished = false;
  let resolveDone;
  const done = new Promise((resolve) => {
    resolveDone = resolve;
  });

  function show(progress) {
    // Reduced motion: index.html holds the fill still (CSS, under prefers-reduced-motion); an
    // inline transform here would override that and step the bar every frame instead.
    if (!reducedMotion) fill.style.transform = `scaleX(${progress})`;
    bar.setAttribute('aria-valuenow', String(Math.round(progress * 100)));
  }

  function finish(fadeSec) {
    if (finished) return;
    finished = true;
    show(1);
    layer.style.setProperty('--loading-fade-ms', `${Math.round(fadeSec * 1000)}ms`);
    layer.classList.add('is-leaving');
    resolveDone();
    wait(fadeSec * 1000, () => layer.remove());
  }

  function tick() {
    if (finished) return;
    const elapsed = now();
    show(loadingProgress(elapsed, ready, loading));
    if (loadingDone(elapsed, ready, loading)) finish(reducedMotion ? 0 : loading.fadeSec);
    else frame(tick);
  }

  tick();
  return {
    done,
    // The game has drawn its first frame.
    markReady() {
      ready = true;
    },
    // Removes the layer at once (the graphics help screen needs the page).
    dismiss() {
      finish(0);
    },
  };
}
