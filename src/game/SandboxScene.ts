import Phaser from 'phaser';
import type { InputController, PlayerSnapshot, TimelineCommand, TimelineState } from '../contracts/index';
import { SimulationClock } from '../core/simulationClock';
import { createKeyboardInput } from '../features/input/index';
import { createLevel, sandboxLevel, firstPuzzle, evaluatePuzzle, type PhaserLevel } from '../features/level/index';
import { createPlayer, type PhaserPlayer } from '../features/player/index';

import { createGraphics } from '../features/graphics/index';
import { MovementSession } from './MovementSession';

export const RESET_SANDBOX = 'sandbox:reset';

export interface SandboxTelemetry {
  readonly tick: number;
  readonly player: PlayerSnapshot;
  readonly timeline: TimelineState;
}

export class SandboxScene extends Phaser.Scene {
  private readonly clock = new SimulationClock();
  private readonly session = new MovementSession();
  private visuals?: ReturnType<typeof createGraphics>;
  private echoGroup?: Phaser.Physics.Arcade.StaticGroup;
  private echoCollider?: Phaser.Physics.Arcade.Collider;
  private readonly echoPlatforms = new Map<string, Phaser.GameObjects.Rectangle>();
  private usedEcho = false;
  private won = false;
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
    this.session.reset(); this.usedEcho=false; this.won=false;
    this.drawBackdrop();
    this.physics.world.setBounds(0, 0, sandboxLevel.size.width, sandboxLevel.size.height);
    this.level = createLevel(this, sandboxLevel);
    this.player = createPlayer(this, sandboxLevel.spawn);
    this.collider = this.physics.add.collider(this.player.sprite, this.level.platforms);
    this.keyboard = createKeyboardInput();
    this.visuals = createGraphics(this);
    this.echoGroup = this.physics.add.staticGroup();
    this.echoCollider = this.physics.add.collider(this.player.sprite, this.echoGroup, (_player, platform) => {
      if (platform instanceof Phaser.GameObjects.Rectangle && this.player && this.player.snapshot().position.y + 19 <= platform.y - platform.height/2 + 6) this.usedEcho = true;
    });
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
    this.player.setInput(this.won ? {moveX:0,jumpPressed:false,resetPressed:false} : input);
  };

  private readonly afterPhysicsStep = (): void => {
    this.clock.advance();
    if (this.player) {
      const snapshot=this.player.snapshot();
      if (!this.won) this.session.step(snapshot);
      this.reconcileEffects();
      this.won = this.won || evaluatePuzzle(snapshot,this.usedEcho)==='won';
      this.visuals?.update(snapshot,this.session.samples,this.session.signals,this.won);
    }
    this.publishState();
  };

  private readonly clearInput = (): void => {
    this.keyboard?.clear();
    this.player?.setInput({ moveX: 0, jumpPressed: false, resetPressed: false });
  };

  private readonly resetSandbox = (): void => {
    this.clearInput();
    this.clock.reset();
    this.session.reset(); this.usedEcho=false; this.won=false; this.reconcileEffects();
    this.visuals?.destroy(); this.visuals=createGraphics(this);
    this.player?.reset(sandboxLevel.spawn);
    this.publishState();
  };

  private publishState(): void {
    if (!this.player) return;
    const telemetry = { tick: this.clock.current().tick, player: this.player.snapshot(), timeline: this.session.state(this.won) };
    this.onStep?.(telemetry);
  }

  command(command: TimelineCommand): void {
    if (!this.player || this.won) return;
    const origin=this.session.command(command,this.player.snapshot());
    if(origin) { this.clearInput(); this.player.reset(origin); }
    this.reconcileEffects();
    this.visuals?.update(this.player.snapshot(),this.session.samples,this.session.signals,this.won);
    this.publishState();
  }

  private reconcileEffects(): void {
    if(!this.echoGroup) return;
    const active=new Set<string>();
    for(const effect of this.session.effects) {
      if(effect.kind!=='platform') continue;
      active.add(effect.id);
      let rectangle=this.echoPlatforms.get(effect.id);
      if(!rectangle) {
        rectangle=this.add.rectangle(0,0,effect.size.width,effect.size.height,0xffd477).setStrokeStyle(2,0xfff0bd).setDepth(4);
        this.echoGroup.add(rectangle); this.echoPlatforms.set(effect.id,rectangle);
      }
      rectangle.setPosition(effect.position.x+effect.size.width/2,effect.position.y+effect.size.height/2);
      if(rectangle.body instanceof Phaser.Physics.Arcade.StaticBody) rectangle.body.updateFromGameObject();
    }
    for(const [id,rectangle] of this.echoPlatforms) if(!active.has(id)) { rectangle.destroy(); this.echoPlatforms.delete(id); }
  }

  private drawBackdrop(): void {
    const graphic=this.add.graphics();
    graphic.lineStyle(1,0x577795,0.12);
    for(let x=0;x<=960;x+=40) graphic.lineBetween(x,0,x,540);
    for(let y=0;y<=540;y+=40) graphic.lineBetween(0,y,960,y);
    this.add.text(38,32,'01 / THE FIRST ECHO',{fontFamily:'monospace',fontSize:'20px',color:'#c4e9e0'});
    this.add.text(38,65,'Record two matching jumps. Freeze their overlap. Climb your echo.',{fontFamily:'monospace',fontSize:'14px',color:'#a0b5ca'});
    const exit=firstPuzzle.exit;
    this.add.rectangle(exit.x+exit.width/2,exit.y+exit.height/2,exit.width,exit.height,0x245943,0.6).setStrokeStyle(2,0x8bf4cb);
    this.add.text(exit.x+exit.width/2,exit.y-24,'EXIT',{fontFamily:'monospace',fontSize:'16px',color:'#8bf4cb'}).setOrigin(0.5);
    this.add.text(255,441,'RECORDING PERCH',{fontFamily:'monospace',fontSize:'14px',color:'#95b6ca'});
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
    this.visuals?.destroy(); this.visuals=undefined;
    this.session.reset();
    if(this.echoCollider?.world) this.echoCollider.destroy();
    this.echoCollider=undefined;
    this.echoGroup?.destroy(true,true); this.echoGroup=undefined; this.echoPlatforms.clear();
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
