// Frame loop. update(dt) advances the world and is skipped while paused.
// render(dt) always runs, so the frozen tank stays on screen behind a video or card.

export function createLoop({
  update,
  render,
  raf = (fn) => requestAnimationFrame(fn),
  caf = (id) => cancelAnimationFrame(id),
  maxDt = 0.1,
}) {
  let last = null;
  let handle = null;
  let running = false;
  let paused = false;

  function frame(time) {
    handle = null;
    const dt = last === null ? 0 : Math.min((time - last) / 1000, maxDt);
    last = time;
    if (!paused) update(dt);
    if (!running) return;
    render(dt);
    if (running) handle = raf(frame);
  }

  return {
    start() {
      if (running) return;
      running = true;
      last = null;
      handle = raf(frame);
    },
    stop() {
      running = false;
      if (handle !== null) caf(handle);
      handle = null;
    },
    pause() {
      paused = true;
    },
    resume() {
      paused = false;
    },
    isPaused: () => paused,
  };
}
