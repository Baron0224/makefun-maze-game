// Keyboard and mouse: WASD or arrows to walk, Space for chalk, click a
// corridor to walk there, P pauses, R restarts the descent, M mutes.

export const ACTION_CHALK = 1;
export const ACTION_PAUSE = 2;
export const ACTION_RESTART = 4;
export const ACTION_CONFIRM = 8;
export const ACTION_MUTE = 16;

const KEY_DIRS = {
  ArrowUp: { x: 0, y: -1 },
  KeyW: { x: 0, y: -1 },
  ArrowDown: { x: 0, y: 1 },
  KeyS: { x: 0, y: 1 },
  ArrowLeft: { x: -1, y: 0 },
  KeyA: { x: -1, y: 0 },
  ArrowRight: { x: 1, y: 0 },
  KeyD: { x: 1, y: 0 },
};

export function createInput(canvas, onCellClick) {
  const held = new Set();
  let actions = 0;
  window.addEventListener('keydown', (event) => {
    if (KEY_DIRS[event.code]) {
      held.add(event.code);
      event.preventDefault();
      return;
    }
    if (event.repeat) return;
    if (event.code === 'Space') {
      actions |= ACTION_CHALK;
      event.preventDefault();
    } else if (event.code === 'KeyP' || event.code === 'Escape') actions |= ACTION_PAUSE;
    else if (event.code === 'KeyR') actions |= ACTION_RESTART;
    else if (event.code === 'KeyM') actions |= ACTION_MUTE;
    else if (event.code === 'Enter') actions |= ACTION_CONFIRM;
  });
  window.addEventListener('keyup', (event) => held.delete(event.code));
  window.addEventListener('blur', () => held.clear());
  canvas.addEventListener('pointerdown', (event) => {
    const rect = canvas.getBoundingClientRect();
    onCellClick(event.clientX - rect.left, event.clientY - rect.top, rect.width, rect.height);
  });
  return {
    /** Current walk direction from held keys, or null. */
    direction() {
      let x = 0;
      let y = 0;
      for (const code of held) {
        x += KEY_DIRS[code].x;
        y += KEY_DIRS[code].y;
      }
      if (x === 0 && y === 0) return null;
      return { x, y };
    },
    /** One-shot actions since the last call. */
    takeActions() {
      const taken = actions;
      actions = 0;
      return taken;
    },
  };
}
