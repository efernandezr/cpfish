// The jellyfish (Plan 4b spec 5): jellyfish.count of them in the tank's back left corner. Each has
// a home around jellyfish.center (on a circle of `spread` for the odd ones and `inner` times that
// for the even ones, at the angle of its phase), rises and sinks between minY and maxY once every
// riseSec on its own phase, and sways `sway` sideways every swaySec. Pure: no Three.js, no DOM.

// Each jellyfish's home on the sand's map and its phase, in config order.
export function jellyHomes(jellyfish) {
  return jellyfish.phases.slice(0, jellyfish.count).map((phase, i) => {
    const reach = jellyfish.spread * (i % 2 === 1 ? 1 : jellyfish.inner);
    return { x: jellyfish.center.x + reach * Math.cos(phase), z: jellyfish.center.z + reach * Math.sin(phase), phase };
  });
}

// Where every jellyfish is at the tank's `time`: [{ position: { x, y, z }, phase }].
export function jellyPoses(time, jellyfish) {
  const rise = (2 * Math.PI * time) / jellyfish.riseSec;
  const sway = (2 * Math.PI * time) / jellyfish.swaySec;
  return jellyHomes(jellyfish).map((home) => ({
    position: {
      x: home.x + jellyfish.sway * Math.sin(sway + home.phase),
      y: jellyfish.minY + (jellyfish.maxY - jellyfish.minY) * (0.5 - 0.5 * Math.cos(rise + home.phase)),
      z: home.z + jellyfish.sway * Math.cos(sway + 1.3 * home.phase),
    },
    phase: home.phase,
  }));
}
