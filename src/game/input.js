// Keyboard and mouse input. Held keys are read as axes every frame.
// Single-press actions (Esc, H) fire their handlers once per press.

const NAVIGATION_CODES = new Set(['Space', 'ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight']);

export function axesFrom(down) {
  const axis = (plus, minus) => (plus ? 1 : 0) - (minus ? 1 : 0);
  return {
    // Arrows drive (Up/Down forward and back, Left/Right turn), A/D turn too, W/S rise and dive
    // (Task 17, ruling P50).
    forward: axis(down.has('ArrowUp'), down.has('ArrowDown')),
    turn: axis(down.has('KeyA') || down.has('ArrowLeft'), down.has('KeyD') || down.has('ArrowRight')),
    vertical: axis(down.has('KeyW'), down.has('KeyS')),
    // Space is the only fire key; held, it keeps firing at the torpedo cooldown (Task 7).
    fire: down.has('Space'),
  };
}

function isTyping(event) {
  const element = event.target;
  return Boolean(element && typeof element.closest === 'function' && element.closest('input, textarea, select'));
}

export function createInput(target, canvas) {
  const down = new Set();
  const handlers = new Map();
  let dragActive = false;
  let dragDeltaX = 0;
  let dragDeltaY = 0;
  let lastX = 0;
  let lastY = 0;
  let enabled = true;

  const listeners = [
    [target, 'keydown', (event) => {
      if (isTyping(event)) return;
      if (!event.repeat) for (const fn of handlers.get(event.code) ?? []) fn(event);
      if (!enabled) return;
      if (NAVIGATION_CODES.has(event.code)) event.preventDefault();
      down.add(event.code);
    }],
    [target, 'keyup', (event) => down.delete(event.code)],
    [target, 'blur', () => {
      down.clear();
      dragActive = false;
    }],
    [canvas, 'pointerdown', (event) => {
      dragActive = true;
      lastX = event.clientX;
      lastY = event.clientY;
    }],
    [target, 'pointermove', (event) => {
      if (!dragActive) return;
      dragDeltaX += event.clientX - lastX;
      dragDeltaY += event.clientY - lastY;
      lastX = event.clientX;
      lastY = event.clientY;
    }],
    [target, 'pointerup', () => {
      dragActive = false;
    }],
  ];
  for (const [element, type, fn] of listeners) element.addEventListener(type, fn);

  return {
    axes: () => axesFrom(down),
    onPress(code, fn) {
      if (!handlers.has(code)) handlers.set(code, []);
      handlers.get(code).push(fn);
    },
    takeDrag() {
      const drag = { active: dragActive, deltaX: dragDeltaX, deltaY: dragDeltaY };
      dragDeltaX = 0;
      dragDeltaY = 0;
      return drag;
    },
    clear() {
      down.clear();
      dragActive = false;
      dragDeltaX = 0;
      dragDeltaY = 0;
    },
    // While disabled, keydown still fires onPress handlers (Escape checks the flow itself)
    // but records no held key and calls no preventDefault, so a menu or a card gets Space,
    // Enter and the arrows normally. Enabling clears the held set and any drag, so a key
    // held through a card or a video can never keep firing or moving the sub after resume.
    setEnabled(next) {
      enabled = next;
      if (enabled) {
        down.clear();
        dragActive = false;
        dragDeltaX = 0;
        dragDeltaY = 0;
      }
    },
    dispose() {
      for (const [element, type, fn] of listeners) element.removeEventListener(type, fn);
    },
  };
}
