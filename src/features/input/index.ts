import type { InputController, PlayerInput } from '../../contracts/index';

const MOVEMENT_KEYS = new Set(['ArrowLeft', 'ArrowRight', 'ArrowUp', 'KeyA', 'KeyD', 'KeyW', 'Space', 'KeyR']);
const JUMP_KEYS = new Set(['ArrowUp', 'KeyW', 'Space']);

/** Keyboard adapter. Edges are consumed on sampling; focus loss clears held keys. */
export function createKeyboardInput(target: Window = window): InputController {
  const held = new Set<string>();
  let jumpPressed = false;
  let resetPressed = false;
  let destroyed = false;

  const clear = (): void => {
    held.clear();
    jumpPressed = false;
    resetPressed = false;
  };

  const onKeyDown = (event: KeyboardEvent): void => {
    if (!MOVEMENT_KEYS.has(event.code)) return;
    if (typeof HTMLElement !== 'undefined' && event.target instanceof HTMLElement
      && event.target.closest('input, textarea, select, button, [contenteditable="true"]')) return;
    event.preventDefault();
    if (!held.has(event.code) && !event.repeat) {
      if (JUMP_KEYS.has(event.code)) jumpPressed = true;
      if (event.code === 'KeyR') resetPressed = true;
    }
    held.add(event.code);
  };

  const onKeyUp = (event: KeyboardEvent): void => {
    held.delete(event.code);
  };

  target.addEventListener('keydown', onKeyDown);
  target.addEventListener('keyup', onKeyUp);
  target.addEventListener('blur', clear);

  return {
    sample(): PlayerInput {
      const left = held.has('ArrowLeft') || held.has('KeyA');
      const right = held.has('ArrowRight') || held.has('KeyD');
      const result: PlayerInput = {
        moveX: left === right ? 0 : left ? -1 : 1,
        jumpPressed,
        resetPressed,
      };
      jumpPressed = false;
      resetPressed = false;
      return result;
    },
    clear,
    destroy(): void {
      if (destroyed) return;
      destroyed = true;
      clear();
      target.removeEventListener('keydown', onKeyDown);
      target.removeEventListener('keyup', onKeyUp);
      target.removeEventListener('blur', clear);
    },
  };
}
