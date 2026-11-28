import Phaser from 'phaser';
import type { LevelDefinition } from '../../contracts/index';

export const sandboxLevel: LevelDefinition = {
  id: 'movement-lab',
  size: { width: 960, height: 540 },
  spawn: { x: 110, y: 470 },
  platforms: [
    { id: 'floor', position: { x: 0, y: 508 }, size: { width: 960, height: 32 } },
    { id: 'step-one', position: { x: 248, y: 416 }, size: { width: 170, height: 18 } },
    { id: 'step-two', position: { x: 502, y: 340 }, size: { width: 146, height: 18 } },
    { id: 'step-three', position: { x: 736, y: 258 }, size: { width: 140, height: 18 } },
  ],
};

export interface PhaserLevel {
  readonly platforms: Phaser.Physics.Arcade.StaticGroup;
  destroy(): void;
}

/** Build placeholder geometry from data; no puzzle rules or player dependency. */
export function createLevel(scene: Phaser.Scene, definition: LevelDefinition): PhaserLevel {
  const platforms = scene.physics.add.staticGroup();
  const decoration = scene.add.graphics();
  let destroyed = false;
  for (const platform of definition.platforms) {
    const { x, y } = platform.position;
    const { width, height } = platform.size;
    const rectangle = scene.add.rectangle(x + width / 2, y + height / 2, width, height, 0x26364e);
    rectangle.setStrokeStyle(1, 0x48617a);
    platforms.add(rectangle);
    decoration.fillStyle(0x6bb4c9, 0.85);
    decoration.fillRect(x, y, width, 3);
    if (platform.id !== 'floor') {
      decoration.lineStyle(1, 0x233347, 0.8);
      decoration.lineBetween(x + 10, y + height, x + 10, 508);
      decoration.lineBetween(x + width - 10, y + height, x + width - 10, 508);
    }
  }
  return {
    platforms,
    destroy(): void {
      if (destroyed) return;
      destroyed = true;
      // Phaser may already have destroyed this group during scene plugin shutdown.
      platforms.destroy(true, true);
      decoration.destroy();
    },
  };
}
