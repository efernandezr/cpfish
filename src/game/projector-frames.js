// The projector screen's rhythm (Plan 4 spec 5.2). Pure: no three, no DOM. time: the tank's
// seconds (they stop with the tank). The loop is the title card (frame 0), then one frame per
// file in config.projector.frames, then the title again.

export function frameCount(frames) {
  return 1 + frames.length;
}

// Which frame shows at `time`, each one secondsPerFrame long.
export function frameAt(time, count, secondsPerFrame) {
  return Math.floor(Math.max(0, time) / secondsPerFrame) % count;
}

// The first flickerMs of every frame after the very first: the screen dims and the cone brightens.
export function flickerOn(time, secondsPerFrame, flickerMs) {
  if (time < secondsPerFrame) return false;
  return (time % secondsPerFrame) * 1000 < flickerMs;
}

// What frame `index` draws: the title card, the loaded image of its file, or a placeholder card
// ("Highlight 3") while that image has not arrived (or never will). loaded: a Map from a file
// name to its image.
export function frameSource(index, frames, loaded) {
  if (index === 0) return { kind: 'title' };
  const file = frames[index - 1];
  const image = loaded.get(file);
  return image ? { kind: 'image', file, image } : { kind: 'placeholder', number: index };
}

// The images load once the sub first comes within radius of the screen (spec 5.2).
export function nearScreen(subPosition, screen, radius) {
  const dx = subPosition.x - screen.x;
  const dy = subPosition.y - screen.y;
  const dz = subPosition.z - screen.z;
  return dx * dx + dy * dy + dz * dz <= radius * radius;
}
