import type { LevelDefinition, PlayerSnapshot } from '../../contracts/index';

const level: LevelDefinition = {
  id: 'first-echo',
  size: { width: 960, height: 540 },
  spawn: { x: 110, y: 470 },
  platforms: [
    { id: 'floor', position: { x: 0, y: 508 }, size: { width: 960, height: 32 } },
    { id: 'recording-perch', position: { x: 240, y: 416 }, size: { width: 220, height: 18 } },
    { id: 'exit-ledge', position: { x: 620, y: 258 }, size: { width: 240, height: 18 } },
  ],
};

export const firstPuzzle = {
  level,
  exit: { x: 776, y: 190, width: 64, height: 68 },
  instructions: [
    'Jump onto the low perch. Record a jump to the right, then record a matching take.',
    'Play both echoes together. Pause or scrub until they overlap near the gap at mid-jump.',
    'Use the glowing echo platform as a step to the high ledge, then enter the exit.',
  ] as readonly string[],
};

/** Completion requires actually landing on an echo platform earlier in this attempt. */
export function evaluatePuzzle(player: PlayerSnapshot, usedEcho: boolean): 'playing' | 'won' {
  const { x, y, width, height } = firstPuzzle.exit;
  return usedEcho && player.grounded
    && player.position.x >= x && player.position.x <= x + width
    && player.position.y >= y && player.position.y <= y + height
    ? 'won' : 'playing';
}
