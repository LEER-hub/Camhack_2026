import Phaser from 'phaser';
import type { PlayerController, PlayerInput, PlayerSnapshot, Vec2 } from '../../contracts/index';

const PLAYER_TEXTURE = 'sandbox-player';
const MOVE_SPEED = 260;
const JUMP_SPEED = 480;

/** Phaser-specific view stays outside the shared, numeric PlayerController port. */
export interface PhaserPlayer extends PlayerController {
  readonly sprite: Phaser.Physics.Arcade.Sprite;
}

export function createPlayer(scene: Phaser.Scene, spawn: Vec2): PhaserPlayer {
  if (!scene.textures.exists(PLAYER_TEXTURE)) {
    const graphic = scene.add.graphics();
    graphic.fillStyle(0x8bf4cb);
    graphic.fillRoundedRect(0, 0, 28, 38, 4);
    graphic.lineStyle(2, 0xd9fff0);
    graphic.strokeRoundedRect(1, 1, 26, 36, 3);
    graphic.fillStyle(0x123d36);
    graphic.fillRect(18, 10, 4, 5);
    graphic.fillStyle(0x3a9a7f);
    graphic.fillRect(5, 30, 18, 3);
    graphic.generateTexture(PLAYER_TEXTURE, 28, 38);
    graphic.destroy();
  }

  const sprite = scene.physics.add.sprite(spawn.x, spawn.y, PLAYER_TEXTURE);
  sprite.setCollideWorldBounds(true).setDepth(5);
  sprite.setMaxVelocity(380, 900);
  const body = sprite.body as Phaser.Physics.Arcade.Body;
  let facing: -1 | 1 = 1;

  return {
    sprite,
    setInput(input: PlayerInput): void {
      sprite.setVelocityX(input.moveX * MOVE_SPEED);
      if (input.moveX !== 0) {
        facing = input.moveX;
        sprite.setFlipX(facing === -1);
      }
      if (input.jumpPressed && (body.blocked.down || body.touching.down)) {
        sprite.setVelocityY(-JUMP_SPEED);
      }
    },
    snapshot(): PlayerSnapshot {
      return {
        position: { x: body.position.x + body.halfWidth, y: body.position.y + body.halfHeight },
        velocity: { x: body.velocity.x, y: body.velocity.y },
        grounded: body.blocked.down || body.touching.down,
        facing,
      };
    },
    reset(position: Vec2): void {
      body.reset(position.x, position.y);
      sprite.setVelocity(0, 0).setFlipX(false);
      facing = 1;
    },
    destroy(): void {
      sprite.destroy();
    },
  };
}
