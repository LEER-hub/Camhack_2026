import Phaser from 'phaser';
import type { InputController, PlayerSnapshot } from '../contracts/index';
import { SimulationClock } from '../core/simulationClock';
import { createKeyboardInput } from '../features/input/index';
import { createLevel, sandboxLevel, type PhaserLevel } from '../features/level/index';
import { createPlayer, type PhaserPlayer } from '../features/player/index';

export const RESET_SANDBOX = 'sandbox:reset';

export interface SandboxTelemetry {
  readonly tick: number;
  readonly player: PlayerSnapshot;
}

export class SandboxScene extends Phaser.Scene {
  private readonly clock = new SimulationClock();
  private keyboard?: InputController;
  private player?: PhaserPlayer;
  private level?: PhaserLevel;
  private collider?: Phaser.Physics.Arcade.Collider;
  private world?: Phaser.Physics.Arcade.World;
  private lifecycleGame?: Phaser.Game;

  constructor(private readonly onStep?: (telemetry: SandboxTelemetry) => void) {
    super('Sandbox');
  }

  create(): void {
    this.clock.reset();
    this.drawBackdrop();
    this.physics.world.setBounds(0, 0, sandboxLevel.size.width, sandboxLevel.size.height);
    this.level = createLevel(this, sandboxLevel);
    this.player = createPlayer(this, sandboxLevel.spawn);
    this.collider = this.physics.add.collider(this.player.sprite, this.level.platforms);
    this.keyboard = createKeyboardInput();
    this.world = this.physics.world;
    this.lifecycleGame = this.game;

    // PRE_UPDATE precedes Arcade's automatic UPDATE listener. No second physics loop.
    this.events.on(Phaser.Scenes.Events.PRE_UPDATE, this.sampleInput);
    this.world.on(Phaser.Physics.Arcade.Events.WORLD_STEP, this.afterPhysicsStep);
    this.events.on(Phaser.Scenes.Events.PAUSE, this.clearInput);
    this.events.on(Phaser.Scenes.Events.RESUME, this.clearInput);
    this.game.events.on(Phaser.Core.Events.BLUR, this.clearInput);
    this.game.events.on(RESET_SANDBOX, this.resetSandbox);
    this.events.once(Phaser.Scenes.Events.SHUTDOWN, this.shutdown, this);
    this.events.once(Phaser.Scenes.Events.DESTROY, this.shutdown, this);
    this.publishState();
  }

  private readonly sampleInput = (): void => {
    const input = this.keyboard?.sample();
    if (!input || !this.player) return;
    if (input.resetPressed) {
      this.resetSandbox();
      return;
    }
    this.player.setInput(input);
  };

  private readonly afterPhysicsStep = (): void => {
    this.clock.advance();
    this.publishState();
  };

  private readonly clearInput = (): void => {
    this.keyboard?.clear();
    this.player?.setInput({ moveX: 0, jumpPressed: false, resetPressed: false });
  };

  private readonly resetSandbox = (): void => {
    this.clearInput();
    this.clock.reset();
    this.player?.reset(sandboxLevel.spawn);
    this.publishState();
  };

  private publishState(): void {
    if (!this.player) return;
    const telemetry = { tick: this.clock.current().tick, player: this.player.snapshot() };
    this.onStep?.(telemetry);
  }

  private drawBackdrop(): void {
    const graphic = this.add.graphics();
    graphic.lineStyle(1, 0x577795, 0.10);
    for (let x = 0; x <= 960; x += 40) graphic.lineBetween(x, 0, x, 540);
    for (let y = 0; y <= 540; y += 40) graphic.lineBetween(0, y, 960, y);
    graphic.lineStyle(1, 0x6f90b1, 0.16);
    graphic.strokeRect(32, 32, 896, 476);

    this.add.text(48, 46, 'MOVEMENT SANDBOX', {
      fontFamily: 'monospace', fontSize: '15px', color: '#a2b9cc', letterSpacing: 2,
    });
    this.add.text(48, 72, 'One player. A few platforms. Room for echoes.', {
      fontFamily: 'monospace', fontSize: '13px', color: '#718ba3',
    });

    graphic.lineStyle(2, 0xa5a1f5, 0.45);
    graphic.strokeRoundedRect(786, 186, 40, 72, 16);
    graphic.lineStyle(1, 0xa5a1f5, 0.18);
    graphic.strokeRoundedRect(778, 178, 56, 80, 20);
    this.add.text(807, 151, 'PUZZLE SPACE', {
      fontFamily: 'monospace', fontSize: '11px', color: '#9696c6', letterSpacing: 1,
    }).setOrigin(0.5);
    this.add.text(807, 167, 'placeholder', {
      fontFamily: 'monospace', fontSize: '11px', color: '#69748e',
    }).setOrigin(0.5);

    this.add.text(76, 504, 'SPAWN', {
      fontFamily: 'monospace', fontSize: '10px', color: '#b2e6d1', letterSpacing: 2,
      backgroundColor: '#172839', padding: { x: 6, y: 3 },
    }).setOrigin(0, 1);
    this.add.text(936, 525, 'PLACEHOLDER GEOMETRY / NO PUZZLE RULES YET', {
      fontFamily: 'monospace', fontSize: '10px', color: '#9bb0c7', letterSpacing: 1,
    }).setOrigin(1, 0.5).setDepth(10);
  }

  private shutdown(): void {
    // Scene plugins tear down before this listener; physics.world may already be null.
    // Game destruction emits DESTROY directly, while scene restart emits SHUTDOWN.
    this.events.off(Phaser.Scenes.Events.SHUTDOWN, this.shutdown, this);
    this.events.off(Phaser.Scenes.Events.DESTROY, this.shutdown, this);
    this.events.off(Phaser.Scenes.Events.PRE_UPDATE, this.sampleInput);
    this.events.off(Phaser.Scenes.Events.PAUSE, this.clearInput);
    this.events.off(Phaser.Scenes.Events.RESUME, this.clearInput);
    this.world?.off(Phaser.Physics.Arcade.Events.WORLD_STEP, this.afterPhysicsStep);
    this.lifecycleGame?.events.off(Phaser.Core.Events.BLUR, this.clearInput);
    this.lifecycleGame?.events.off(RESET_SANDBOX, this.resetSandbox);
    this.keyboard?.destroy();
    if (this.collider?.world) this.collider.destroy();
    this.player?.destroy();
    this.level?.destroy();
    this.keyboard = undefined;
    this.collider = undefined;
    this.player = undefined;
    this.level = undefined;
    this.world = undefined;
    this.lifecycleGame = undefined;
    this.clock.reset();
  }
}
