// Input: keyboard (WASD/arrows + tool keys) and mouse (click a path to
// walk it, click sidebar buttons). Held keys keep the gardener moving.
import { DIRS } from './config.js';

const KEY_DIRS = {
  ArrowUp: DIRS[0], KeyW: DIRS[0],
  ArrowRight: DIRS[1], KeyD: DIRS[1],
  ArrowDown: DIRS[2], KeyS: DIRS[2],
  ArrowLeft: DIRS[3], KeyA: DIRS[3],
};

export function bindInput(canvas, handlers) {
  const held = [];
  window.addEventListener('keydown', (event) => {
    if (KEY_DIRS[event.code]) {
      event.preventDefault();
      if (!held.includes(event.code)) held.push(event.code);
      handlers.onDirection(KEY_DIRS[event.code]);
    } else if (event.code === 'KeyG') handlers.onGust();
    else if (event.code === 'KeyX' || event.code === 'Space') { event.preventDefault(); handlers.onShears(); }
    else if (event.code === 'KeyP' || event.code === 'Escape') handlers.onPause();
    else if (event.code === 'KeyR') handlers.onRestart();
    else if (event.code === 'KeyM') handlers.onMute();
    else if (event.code === 'Enter') handlers.onConfirm();
  });
  window.addEventListener('keyup', (event) => {
    const at = held.indexOf(event.code);
    if (at >= 0) held.splice(at, 1);
  });
  canvas.addEventListener('pointerdown', (event) => {
    const rect = canvas.getBoundingClientRect();
    const x = (event.clientX - rect.left) * canvas.width / rect.width;
    const y = (event.clientY - rect.top) * canvas.height / rect.height;
    handlers.onClick(x, y);
  });
  return {
    heldDirection() {
      return held.length ? KEY_DIRS[held[held.length - 1]] : null;
    },
  };
}
