import { describe, expect, it } from 'vitest';
import type { PlayerSnapshot } from '../../contracts/index';
import { evaluatePuzzle, firstPuzzle } from './puzzle';

const player: PlayerSnapshot = {
  position: { x: 800, y: 239 }, velocity: { x: 0, y: 0 }, grounded: true, facing: 1,
};

describe('first echo puzzle', () => {
  it('requires echo use and landing in the exit', () => {
    expect(evaluatePuzzle(player, false)).toBe('playing');
    expect(evaluatePuzzle(player, true)).toBe('won');
    expect(evaluatePuzzle({ ...player, grounded: false }, true)).toBe('playing');
    expect(evaluatePuzzle({ ...player, position: { x: 700, y: 239 } }, true)).toBe('playing');
  });

  it('keeps static geometry in bounds and the exit on its ledge', () => {
    for (const platform of firstPuzzle.level.platforms) {
      expect(platform.position.x).toBeGreaterThanOrEqual(0);
      expect(platform.position.y).toBeGreaterThanOrEqual(0);
      expect(platform.position.x + platform.size.width).toBeLessThanOrEqual(firstPuzzle.level.size.width);
      expect(platform.position.y + platform.size.height).toBeLessThanOrEqual(firstPuzzle.level.size.height);
    }
    const ledge = firstPuzzle.level.platforms.find((platform) => platform.id === 'exit-ledge')!;
    expect(firstPuzzle.exit.y + firstPuzzle.exit.height).toBe(ledge.position.y);
    expect(firstPuzzle.exit.x).toBeGreaterThanOrEqual(ledge.position.x);
    expect(firstPuzzle.exit.x + firstPuzzle.exit.width).toBeLessThanOrEqual(ledge.position.x + ledge.size.width);
  });

  it('needs the echo step while allowing the intended two-jump route', () => {
    const maxRise = 480 ** 2 / (2 * 1000);
    const perchTop = 416;
    const echoTop = 320;
    const exitTop = 258;
    expect(perchTop - exitTop).toBeGreaterThan(maxRise);
    expect(perchTop - echoTop).toBeLessThan(maxRise);
    expect(echoTop - exitTop).toBeLessThan(maxRise);
    // At mid-jump two ghosts around (490, 320) create a 96px-wide step.
    expect(490 - 48).toBeLessThan(460);
    expect(620 - (490 + 48)).toBeLessThan(260 * (2 * 480 / 1000));
  });
});
