import Phaser from 'phaser';
import { SIMULATION_HZ, type TimelineCommand, type FeatureId } from '../contracts/index';
import { createFeatureSlots } from './createFeatureSlots';
import { RESET_SANDBOX, SandboxScene, type SandboxTelemetry } from './SandboxScene';

export interface FeatureSummary {
  readonly id: FeatureId;
  readonly status: 'planned' | 'ready';
  readonly detail: string;
}

export interface GameHandle {
  readonly instance: Phaser.Game;
  readonly features: readonly FeatureSummary[];
  reset(): void;
  command(command: TimelineCommand): void;
  destroy(): void;
}

export function createGame(parent: HTMLElement, onStep?: (telemetry: SandboxTelemetry) => void): GameHandle {
  const slots = createFeatureSlots();
  const features: FeatureSummary[] = Object.values(slots).map((feature) => ({
    id: feature.id,
    status: feature.status,
    detail: feature.status === 'planned' ? feature.reason : 'Service available for integration.',
  }));
  const scene = new SandboxScene(onStep);
  const instance = new Phaser.Game({
    type: Phaser.AUTO,
    parent,
    width: 960,
    height: 540,
    backgroundColor: '#0d1725',
    pixelArt: true,
    roundPixels: true,
    scale: { mode: Phaser.Scale.FIT, autoCenter: Phaser.Scale.CENTER_BOTH },
    physics: {
      default: 'arcade',
      arcade: { gravity: { x: 0, y: 1000 }, fixedStep: true, fps: SIMULATION_HZ, debug: false },
    },
    scene: [scene],
    banner: false,
  });
  let destroyed = false;
  return {
    instance,
    features,
    command(command): void { if(!destroyed) scene.command(command); },
    reset(): void {
      if (!destroyed) instance.events.emit(RESET_SANDBOX);
    },
    destroy(): void {
      if (destroyed) return;
      destroyed = true;
      instance.destroy(true);
    },
  };
}
