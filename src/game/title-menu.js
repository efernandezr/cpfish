// The title menu's cursor (demo design section 4). Pure: returns new menus, never mutates.

export const TITLE_ITEMS = Object.freeze([
  Object.freeze({ id: 'start', enabled: true }),
  Object.freeze({ id: 'howto', enabled: true }),
  // Live since the server and its boards exist (Plan 3).
  Object.freeze({ id: 'leaderboard', enabled: true }),
  // Copies the game link (Plan 4 spec 4.4); the title stays.
  Object.freeze({ id: 'share', enabled: true }),
]);

// The title's items with Start greyed outside the open window (Plan 4 spec 4.5): the cursor then
// starts on How to play.
export function titleItems({ startEnabled = true } = {}) {
  return startEnabled ? TITLE_ITEMS : TITLE_ITEMS.map((item) => (item.id === 'start' ? Object.freeze({ ...item, enabled: false }) : item));
}

// The bar runs left to right (Plan 4i); the arrows up and down (and W, S) from the old list keep
// moving the same way, so nobody's habit breaks.
const BACK = ['ArrowLeft', 'KeyA', 'ArrowUp', 'KeyW'];
const FORWARD = ['ArrowRight', 'KeyD', 'ArrowDown', 'KeyS'];
const SELECT = ['Enter', 'NumpadEnter', 'Space'];

export function createTitleMenu(items = TITLE_ITEMS) {
  return { items, cursor: items.findIndex((item) => item.enabled) };
}

// Moves the cursor one enabled item forward (step 1) or back (step -1), wrapping around and
// skipping disabled items.
export function moveCursor(menu, step) {
  const count = menu.items.length;
  let index = menu.cursor;
  for (let tried = 0; tried < count; tried += 1) {
    index = (index + step + count) % count;
    if (menu.items[index].enabled) break;
  }
  return index === menu.cursor ? menu : { ...menu, cursor: index };
}

// The mouse points at an item: an enabled one becomes current, anything else is ignored.
export function pointAt(menu, id) {
  const index = menu.items.findIndex((item) => item.id === id);
  if (index === -1 || index === menu.cursor || !menu.items[index].enabled) return menu;
  return { ...menu, cursor: index };
}

export function selectedItem(menu) {
  return menu.items[menu.cursor].id;
}

// One key: the (possibly moved) menu and, for Enter or Space, the chosen item id.
export function titleMenuKey(menu, code) {
  if (BACK.includes(code)) return { menu: moveCursor(menu, -1), choice: null };
  if (FORWARD.includes(code)) return { menu: moveCursor(menu, 1), choice: null };
  if (SELECT.includes(code)) return { menu, choice: selectedItem(menu) };
  return { menu, choice: null };
}
