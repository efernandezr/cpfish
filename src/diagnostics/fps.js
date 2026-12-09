// Frame rate averaged over a fixed window, for the ?debug overlay and the phase gates.
export function createFpsMeter(windowSec = 1) {
  let frames = 0;
  let elapsed = 0;
  let fps = 0;
  return {
    sample(dt) {
      frames += 1;
      elapsed += dt;
      if (elapsed >= windowSec) {
        fps = frames / elapsed;
        frames = 0;
        elapsed = 0;
      }
      return fps;
    },
    get fps() {
      return fps;
    },
  };
}
