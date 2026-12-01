// Keyboard and pointer input. Held keys steer the keeper; one-shot presses
// (start, pause, gather, eat, craft, build) are queued as bit flags and taken
// once by the loop, so a press between two frames is never lost and never
// counted twice. The mouse does two jobs: a click gathers the nearest
// resource in reach, and moving the mouse aims where a wall segment goes.

export const ACTION_CONFIRM = 1;
export const ACTION_PAUSE = 2;
export const ACTION_GATHER = 4;
export const ACTION_EAT = 8;
export const ACTION_TORCH = 16;
export const ACTION_FIRE = 32;
export const ACTION_WALL = 64;

const UP = new Set(['ArrowUp', 'KeyW']);
const DOWN = new Set(['ArrowDown', 'KeyS']);
const LEFT = new Set(['ArrowLeft', 'KeyA']);
const RIGHT = new Set(['ArrowRight', 'KeyD']);
const CONFIRM = new Set(['Space', 'Enter']);
const PAUSE = new Set(['KeyP', 'Escape']);
const GATHER = new Set(['KeyE']);
const EAT = new Set(['Digit1']);
const TORCH = new Set(['Digit2']);
const FIRE = new Set(['Digit3']);
const WALL = new Set(['Digit4']);

export function createInput(target) {
  let up = false;
  let down = false;
  let left = false;
  let right = false;
  let actions = 0;
  // Where the pointer is in playfield coordinates, for wall placement.
  let pointerX = 0;
  let pointerY = 0;
  let pointerSeen = false;

  window.addEventListener('keydown', (event) => {
    if (UP.has(event.code)) up = true;
    else if (DOWN.has(event.code)) down = true;
    else if (LEFT.has(event.code)) left = true;
    else if (RIGHT.has(event.code)) right = true;
    else if (CONFIRM.has(event.code)) {
      if (!event.repeat) actions |= ACTION_CONFIRM;
    } else if (PAUSE.has(event.code)) {
      if (!event.repeat) actions |= ACTION_PAUSE;
    } else if (GATHER.has(event.code)) {
      if (!event.repeat) actions |= ACTION_GATHER;
    } else if (EAT.has(event.code)) {
      if (!event.repeat) actions |= ACTION_EAT;
    } else if (TORCH.has(event.code)) {
      if (!event.repeat) actions |= ACTION_TORCH;
    } else if (FIRE.has(event.code)) {
      if (!event.repeat) actions |= ACTION_FIRE;
    } else if (WALL.has(event.code)) {
      if (!event.repeat) actions |= ACTION_WALL;
    } else return;
    event.preventDefault();
  });
  window.addEventListener('keyup', (event) => {
    if (UP.has(event.code)) up = false;
    else if (DOWN.has(event.code)) down = false;
    else if (LEFT.has(event.code)) left = false;
    else if (RIGHT.has(event.code)) right = false;
  });
  // A key released while the tab is hidden never sends keyup: let go of everything on blur.
  window.addEventListener('blur', () => {
    up = false;
    down = false;
    left = false;
    right = false;
  });

  function readPointer(event) {
    const rect = target.getBoundingClientRect();
    // The canvas fills the window and the playfield is scaled to fit it; the
    // renderer publishes its transform here for the pointer math to share.
    const view = target.__view || { scale: 1, x: 0, y: 0 };
    pointerX = (event.clientX - rect.left - view.x) / view.scale;
    pointerY = (event.clientY - rect.top - view.y) / view.scale;
    pointerSeen = true;
  }
  target.addEventListener('pointermove', readPointer);
  target.addEventListener('pointerdown', (event) => {
    readPointer(event);
    actions |= ACTION_GATHER;
  });

  return {
    /** Steering as { x: -1..1, y: -1..1 }, normalised so diagonals are no faster. */
    steer() {
      const x = (right ? 1 : 0) - (left ? 1 : 0);
      const y = (down ? 1 : 0) - (up ? 1 : 0);
      if (x === 0 && y === 0) return { x: 0, y: 0 };
      const len = Math.hypot(x, y);
      return { x: x / len, y: y / len };
    },
    /** The one-shot presses since the last call, as ACTION_* flags. */
    takeActions() {
      const taken = actions;
      actions = 0;
      return taken;
    },
    /** The pointer's playfield position, and whether it has been seen yet. */
    pointer() {
      return { x: pointerX, y: pointerY, seen: pointerSeen };
    },
  };
}
