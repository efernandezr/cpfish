// Frame rate and renderer name, shown only with ?debug in the URL.
export function createDebugOverlay(root, rendererName, { doc = document } = {}) {
  const element = doc.createElement('div');
  element.className = 'debug-overlay';
  root.append(element);
  let shownText = null;
  return {
    show(fps, counts) {
      const rounded = Math.round(fps);
      const text = counts
        ? `${rounded} fps · ${counts.calls} calls · ${Math.round(counts.triangles / 1000)}k tris\n${rendererName}`
        : `${rounded} fps\n${rendererName}`;
      if (text === shownText) return;
      shownText = text;
      element.textContent = text;
    },
  };
}
