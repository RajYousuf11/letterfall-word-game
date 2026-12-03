// Keyboard and pointer input. Held keys give a steering direction; one-shot presses
// (bank the tray, drop a letter, pause) are queued as bit flags and taken once by the loop,
// so a press between two frames is never lost and never counted twice. The mouse steers
// the tray too: moving it slides the tray toward the pointer, and clicks are reported with
// their playfield coordinates so the loop can test the on-screen buttons.

export const ACTION_CONFIRM = 1;
export const ACTION_PAUSE = 2;
export const ACTION_SUBMIT = 4;
export const ACTION_DROP = 8;

const LEFT = new Set(['ArrowLeft', 'KeyA']);
const RIGHT = new Set(['ArrowRight', 'KeyD']);
const SUBMIT = new Set(['Space', 'Enter']);
const DROP = new Set(['Backspace', 'Delete']);
const PAUSE = new Set(['KeyP', 'Escape']);

export function createInput(target, view) {
  let left = false;
  let right = false;
  let actions = 0;
  let mouseX = null;
  let mouseActive = false;
  const clicks = [];

  window.addEventListener('keydown', (event) => {
    if (LEFT.has(event.code)) left = true;
    else if (RIGHT.has(event.code)) right = true;
    else if (SUBMIT.has(event.code)) {
      if (!event.repeat) actions |= ACTION_SUBMIT;
    } else if (DROP.has(event.code)) {
      if (!event.repeat) actions |= ACTION_DROP;
    } else if (PAUSE.has(event.code)) {
      if (!event.repeat) actions |= ACTION_PAUSE;
    } else return;
    event.preventDefault();
  });
  window.addEventListener('keyup', (event) => {
    if (LEFT.has(event.code)) left = false;
    else if (RIGHT.has(event.code)) right = false;
  });
  // A key released while the tab is hidden never sends keyup: let go of everything on blur.
  window.addEventListener('blur', () => {
    left = false;
    right = false;
  });
  target.addEventListener('pointermove', (event) => {
    mouseX = (event.clientX - view.x) / view.scale;
    mouseActive = true;
  });
  target.addEventListener('pointerdown', (event) => {
    mouseX = (event.clientX - view.x) / view.scale;
    mouseActive = true;
    clicks.push({ x: (event.clientX - view.x) / view.scale, y: (event.clientY - view.y) / view.scale });
  });

  return {
    /** -1 for left, 1 for right, 0 for neither or both; the mouse steers when no key is held. */
    direction(catcherCentre) {
      if (left || right) return (right ? 1 : 0) - (left ? 1 : 0);
      if (!mouseActive || mouseX === null) return 0;
      if (mouseX > catcherCentre + 12) return 1;
      if (mouseX < catcherCentre - 12) return -1;
      return 0;
    },
    /** The one-shot presses since the last call, as ACTION_* flags. */
    takeActions() {
      const taken = actions;
      actions = 0;
      return taken;
    },
    /** Clicks since the last call, in playfield coordinates. */
    takeClicks() {
      return clicks.splice(0, clicks.length);
    },
  };
}
