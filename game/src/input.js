// Emberfall Isle — keyboard and mouse. Reads the keys every frame into a
// small state the world consumes: a movement vector, whether the mouse is
// held, where it points in the world, and one-shot actions (interact, craft
// menu, pause, restart, mute, hotbar picks) that the loop takes once.
export const ACTION_CONFIRM = 1;
export const ACTION_INTERACT = 2;
export const ACTION_CRAFT = 4;
export const ACTION_PAUSE = 8;
export const ACTION_RESTART = 16;
export const ACTION_MUTE = 32;
export const ACTION_EAT = 64;

export function createInput(canvas) {
  const keys = new Set();
  let mouseDown = false;
  let mouseX = 0;
  let mouseY = 0;
  let pending = 0;
  let hotbarPick = 0;
  let craftPick = -1;

  const ACTION_KEYS = {
    Enter: ACTION_CONFIRM,
    Space: ACTION_CONFIRM,
    KeyE: ACTION_INTERACT,
    KeyC: ACTION_CRAFT,
    KeyP: ACTION_PAUSE,
    Escape: ACTION_PAUSE,
    KeyR: ACTION_RESTART,
    KeyM: ACTION_MUTE,
    KeyF: ACTION_EAT,
  };

  function onKeyDown(event) {
    if (event.repeat) {
      // Holding a key repeats the event; movement reads the set, actions do not repeat.
      return;
    }
    keys.add(event.code);
    const action = ACTION_KEYS[event.code];
    if (action) {
      pending |= action;
      event.preventDefault();
    }
    if (event.code.startsWith('Digit')) {
      const n = Number(event.code.slice(5));
      if (n >= 1 && n <= 5) hotbarPick = n;
    }
    if (event.code.startsWith('Digit') && pendingCraftMenu) {
      const n = Number(event.code.slice(5));
      if (n >= 1 && n <= 4) craftPick = n - 1;
    }
    if (event.code === 'ArrowUp' || event.code === 'ArrowDown' || event.code === 'ArrowLeft' || event.code === 'ArrowRight') {
      event.preventDefault();
    }
  }
  let pendingCraftMenu = false;

  function onKeyUp(event) {
    keys.delete(event.code);
  }

  function onMouseDown(event) {
    mouseDown = true;
    mouseX = event.clientX;
    mouseY = event.clientY;
    pending |= ACTION_CONFIRM;
  }
  function onMouseUp(event) {
    mouseDown = false;
    mouseX = event.clientX;
    mouseY = event.clientY;
  }
  function onMouseMove(event) {
    mouseX = event.clientX;
    mouseY = event.clientY;
  }
  function onBlur() {
    keys.clear();
    mouseDown = false;
  }

  window.addEventListener('keydown', onKeyDown);
  window.addEventListener('keyup', onKeyUp);
  window.addEventListener('blur', onBlur);
  canvas.addEventListener('mousedown', onMouseDown);
  window.addEventListener('mouseup', onMouseUp);
  window.addEventListener('mousemove', onMouseMove);
  canvas.addEventListener('contextmenu', (event) => event.preventDefault());

  return {
    /** -1/0/1 movement on each axis, from WASD or the arrow keys. */
    direction() {
      const x = (keys.has('KeyD') || keys.has('ArrowRight') ? 1 : 0) - (keys.has('KeyA') || keys.has('ArrowLeft') ? 1 : 0);
      const y = (keys.has('KeyS') || keys.has('ArrowDown') ? 1 : 0) - (keys.has('KeyW') || keys.has('ArrowUp') ? 1 : 0);
      return { x, y };
    },
    get mouseHeld() {
      return mouseDown;
    },
    get mouse() {
      return { x: mouseX, y: mouseY };
    },
    /** One-shot actions since the last take, cleared by reading. */
    takeActions() {
      const taken = pending;
      pending = 0;
      return taken;
    },
    takeHotbarPick() {
      const pick = hotbarPick;
      hotbarPick = 0;
      return pick;
    },
    takeCraftPick() {
      const pick = craftPick;
      craftPick = -1;
      return pick;
    },
    setCraftMenuOpen(open) {
      pendingCraftMenu = open;
    },
  };
}
