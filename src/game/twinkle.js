// Twinkling string lights (Christmas plan, Task 3). Pure: no Three.js, no DOM.
// Each bulb's brightness is a sine at one period, phase-shifted by index so neighbours differ,
// mapped from [-1, 1] to [low, 1]. `still` (reduced motion) holds every bulb at full.
const PHASE_STEP = 2.4;

export function twinkleLevels(time, count, { twinkleSec, low }, still = false) {
  return Array.from({ length: count }, (_, i) => {
    if (still) return 1;
    const wave = Math.sin((time * 2 * Math.PI) / twinkleSec + i * PHASE_STEP);
    return low + ((wave + 1) / 2) * (1 - low);
  });
}
