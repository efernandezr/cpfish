// Just enough of a 2D canvas for the scene tests in node (there is no document): fakeDocument()
// returns { doc, calls }. doc.createElement('canvas') returns a canvas whose 2D context keeps
// every property set on it and records each fillText and strokeText call as { text, x, y,
// maxWidth } in calls.fillText and calls.strokeText; any other drawing call (paths, arcs, rects)
// is accepted and ignored.
export function fakeDocument() {
  const calls = { fillText: [], strokeText: [], canvases: [] };
  const record = (list) => (text, x, y, maxWidth) => list.push({ text, x, y, maxWidth });
  const doc = {
    createElement() {
      const state = {
        fillText: record(calls.fillText),
        strokeText: record(calls.strokeText),
        measureText: (text) => ({ width: String(text).length }),
      };
      const context = new Proxy(state, {
        get: (target, key) => (key in target ? target[key] : () => {}),
      });
      const canvas = { width: 0, height: 0, getContext: () => context };
      calls.canvases.push(canvas);
      return canvas;
    },
  };
  return { doc, calls };
}
