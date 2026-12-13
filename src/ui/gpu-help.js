import { GPU_COPY } from './copy.js';

// Shown instead of a black page when the browser has no WebGL2.
export function showGpuHelp(root, { doc = document } = {}) {
  const screen = doc.createElement('div');
  screen.className = 'gpu-help';
  screen.setAttribute('role', 'alert');
  const title = doc.createElement('h1');
  title.textContent = GPU_COPY.title;
  screen.append(title);
  for (const text of [GPU_COPY.intro, GPU_COPY.chrome, GPU_COPY.edge]) {
    const paragraph = doc.createElement('p');
    paragraph.textContent = text;
    screen.append(paragraph);
  }
  root.append(screen);
  return screen;
}

// Shown on top of the game when WebGL2 works but runs without the graphics chip.
// The HUD reads the has-gpu-banner class on root (src/styles.css) to move its pieces
// display below the banner, so the segments never sit under its text or dismiss button.
export function showSoftwareBanner(root, { doc = document } = {}) {
  const banner = doc.createElement('div');
  banner.className = 'gpu-banner';
  banner.setAttribute('role', 'status');
  const text = doc.createElement('span');
  text.className = 'gpu-banner__text';
  const dismiss = doc.createElement('button');
  dismiss.type = 'button';
  dismiss.className = 'gpu-banner__dismiss';
  dismiss.addEventListener(
    'click',
    () => {
      banner.remove();
      root.classList.remove('has-gpu-banner');
    },
    { once: true },
  );
  banner.append(text, dismiss);
  relabelSoftwareBanner(banner);
  root.classList.add('has-gpu-banner');
  root.append(banner);
  return banner;
}

// The banner's words in the language in force (a language change, Task 11b).
export function relabelSoftwareBanner(banner) {
  banner.querySelector('.gpu-banner__text').textContent = GPU_COPY.softwareBanner;
  banner.querySelector('.gpu-banner__dismiss').textContent = GPU_COPY.dismiss;
}
