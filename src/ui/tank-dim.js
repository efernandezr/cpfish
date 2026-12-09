// A dim layer over the tank canvas, under the HUD and the video (demo design section 6). It is
// the video's scrim: the modal itself stays transparent. show and hide resolve after ms.
export function createTankDim(root, { opacity, doc = document, setTimer = setTimeout } = {}) {
  const element = doc.createElement('div');
  element.className = 'tank-dim';
  element.setAttribute('aria-hidden', 'true');
  element.style.setProperty('--dim-opacity', String(opacity));
  root.prepend(element);

  function fade(on, ms) {
    element.style.setProperty('--dim-ms', `${ms}ms`);
    element.classList.toggle('is-on', on);
    return new Promise((resolve) => {
      if (ms > 0) setTimer(resolve, ms);
      else resolve();
    });
  }

  return {
    element,
    show: (ms) => fade(true, ms),
    hide: (ms) => fade(false, ms),
  };
}
