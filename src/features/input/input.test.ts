import { describe, expect, it } from 'vitest';
import { createKeyboardInput } from './index';

function keyboardEvent(type: string, code: string, repeat = false): Event {
  const event = new Event(type, { cancelable: true });
  Object.defineProperties(event, { code: { value: code }, repeat: { value: repeat } });
  return event;
}

function fixture() {
  const target = new EventTarget();
  // EventTarget provides the event listener seam without loading a DOM/Phaser runtime.
  const input = createKeyboardInput(target as unknown as Window);
  return { input, target };
}

describe('keyboard input', () => {
  it('tracks held movement, neutralizes opposite directions, and restores the remaining direction', () => {
    const { input, target } = fixture();
    target.dispatchEvent(keyboardEvent('keydown', 'KeyA'));
    expect(input.sample().moveX).toBe(-1);
    expect(input.sample().moveX).toBe(-1);
    target.dispatchEvent(keyboardEvent('keydown', 'ArrowRight'));
    expect(input.sample().moveX).toBe(0);
    target.dispatchEvent(keyboardEvent('keyup', 'KeyA'));
    expect(input.sample().moveX).toBe(1);
    input.destroy();
  });

  it('consumes jump/reset edges and ignores keyboard repeat until a key is released', () => {
    const { input, target } = fixture();
    target.dispatchEvent(keyboardEvent('keydown', 'Space'));
    target.dispatchEvent(keyboardEvent('keydown', 'KeyR'));
    expect(input.sample()).toEqual({ moveX: 0, jumpPressed: true, resetPressed: true });
    target.dispatchEvent(keyboardEvent('keydown', 'Space', true));
    expect(input.sample().jumpPressed).toBe(false);
    target.dispatchEvent(keyboardEvent('keyup', 'Space'));
    target.dispatchEvent(keyboardEvent('keydown', 'Space'));
    expect(input.sample().jumpPressed).toBe(true);
    input.destroy();
  });

  it('clears held keys and pending edges on focus loss', () => {
    const { input, target } = fixture();
    target.dispatchEvent(keyboardEvent('keydown', 'KeyD'));
    target.dispatchEvent(keyboardEvent('keydown', 'KeyW'));
    target.dispatchEvent(new Event('blur'));
    expect(input.sample()).toEqual({ moveX: 0, jumpPressed: false, resetPressed: false });
    input.destroy();
  });

  it('removes listeners when disposed and allows repeated disposal', () => {
    const { input, target } = fixture();
    input.destroy();
    input.destroy();
    target.dispatchEvent(keyboardEvent('keydown', 'KeyD'));
    target.dispatchEvent(keyboardEvent('keydown', 'Space'));
    expect(input.sample()).toEqual({ moveX: 0, jumpPressed: false, resetPressed: false });
  });
});
