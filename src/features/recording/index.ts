import {
  SIMULATION_HZ,
  type FeatureSlot,
  type MovementClip,
  type PlayerSnapshot,
  type RecordingFrame,
  type RecordingService,
} from '../../contracts/index';

function copySnapshot(snapshot: PlayerSnapshot): PlayerSnapshot {
  return Object.freeze({
    position: Object.freeze({ x: snapshot.position.x, y: snapshot.position.y }),
    velocity: Object.freeze({ x: snapshot.velocity.x, y: snapshot.velocity.y }),
    grounded: snapshot.grounded,
    facing: snapshot.facing,
  });
}

export function createRecordingFeature(): FeatureSlot<RecordingService> {
  let frames: RecordingFrame[] | null = null;
  let clipId = '';

  const service: RecordingService = {
    start(id, initial): void {
      clipId = id;
      frames = [Object.freeze({ tick: 0, snapshot: copySnapshot(initial) })];
    },
    capture(snapshot): void {
      if (!frames) return;
      frames.push(Object.freeze({ tick: frames.length, snapshot: copySnapshot(snapshot) }));
    },
    stop(): MovementClip | null {
      if (!frames) return null;
      const clip: MovementClip = Object.freeze({
        version: 1,
        id: clipId,
        sampleRateHz: SIMULATION_HZ,
        durationTicks: frames.length - 1,
        frames: Object.freeze(frames),
      });
      frames = null;
      clipId = '';
      return clip;
    },
    getState: () => frames ? 'recording' : 'idle',
    reset(): void {
      frames = null;
      clipId = '';
    },
  };

  return { id: 'recording', status: 'ready', service };
}
