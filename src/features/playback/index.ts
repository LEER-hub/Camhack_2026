import {
  SIMULATION_HZ,
  type FeatureSlot,
  type MovementClip,
  type PlaybackOptions,
  type PlaybackSample,
  type PlaybackService,
  type PlayerSnapshot,
} from '../../contracts/index';

function validRate(direction: PlaybackOptions['direction'], speed: number): void {
  if ((direction !== 'forward' && direction !== 'reverse') || !Number.isFinite(speed) || speed <= 0) {
    throw new RangeError('Playback requires forward/reverse direction and a positive finite speed.');
  }
}

function copySnapshot(snapshot: PlayerSnapshot): PlayerSnapshot {
  return {
    position: { x: snapshot.position.x, y: snapshot.position.y },
    velocity: { x: snapshot.velocity.x, y: snapshot.velocity.y },
    grounded: snapshot.grounded,
    facing: snapshot.facing,
  };
}

function copyClip(clip: MovementClip): MovementClip {
  if (!clip || typeof clip !== 'object' || clip.version !== 1 || typeof clip.id !== 'string' || !clip.id || clip.sampleRateHz !== SIMULATION_HZ
    || !Number.isSafeInteger(clip.durationTicks) || clip.durationTicks < 0
    || !Array.isArray(clip.frames) || clip.frames.length !== clip.durationTicks + 1) {
    throw new RangeError('Invalid movement clip.');
  }
  const frames = Array.from(clip.frames, (frame, tick) => {
    const state = frame?.snapshot;
    if (frame?.tick !== tick || !state || !state.position || !state.velocity
      || ![state.position.x, state.position.y, state.velocity.x, state.velocity.y].every(Number.isFinite)
      || typeof state.grounded !== 'boolean' || (state.facing !== -1 && state.facing !== 1)) {
      throw new RangeError('Invalid movement frame.');
    }
    return { tick, snapshot: copySnapshot(state) };
  });
  return { version: 1, id: clip.id, sampleRateHz: SIMULATION_HZ, durationTicks: clip.durationTicks, frames };
}

export function createPlaybackFeature(): FeatureSlot<PlaybackService> {
  let clip: MovementClip | null = null;
  let options: PlaybackOptions | null = null;
  let cursor = 0;
  let finished = false;

  function sample(): PlaybackSample | null {
    if (!clip || !options) return null;
    const lower = clip.frames[Math.floor(cursor)];
    const upper = clip.frames[Math.min(Math.floor(cursor) + 1, clip.durationTicks)];
    if (!lower || !upper) throw new RangeError('Playback cursor is outside the clip.');
    const alpha = cursor - lower.tick;
    const lerp = (a: number, b: number): number => a + (b - a) * alpha;
    const velocityScale = finished ? 0 : options.speed * (options.direction === 'forward' ? 1 : -1);
    return {
      trackId: options.trackId,
      clipId: clip.id,
      sourceTick: cursor,
      finished,
      snapshot: {
        position: {
          x: lerp(lower.snapshot.position.x, upper.snapshot.position.x) + options.offset.x,
          y: lerp(lower.snapshot.position.y, upper.snapshot.position.y) + options.offset.y,
        },
        velocity: {
          x: finished ? 0 : lerp(lower.snapshot.velocity.x, upper.snapshot.velocity.x) * velocityScale,
          y: finished ? 0 : lerp(lower.snapshot.velocity.y, upper.snapshot.velocity.y) * velocityScale,
        },
        grounded: lower.snapshot.grounded,
        facing: lower.snapshot.facing,
      },
    };
  }

  const service: PlaybackService = {
    load(source, requested): void {
      if (!requested || typeof requested !== 'object') throw new RangeError('Invalid playback options.');
      validRate(requested.direction, requested.speed);
      if (typeof requested.trackId !== 'string' || !requested.trackId || typeof requested.loop !== 'boolean'
        || !requested.offset || ![requested.offset.x, requested.offset.y].every(Number.isFinite)) {
        throw new RangeError('Invalid playback options.');
      }
      const copied = copyClip(source);
      clip = copied;
      options = { ...requested, offset: { x: requested.offset.x, y: requested.offset.y } };
      cursor = requested.direction === 'forward' ? 0 : copied.durationTicks;
      finished = copied.durationTicks === 0;
    },
    setRate(direction, speed): void {
      validRate(direction, speed);
      if (!clip || !options) return;
      options = { ...options, direction, speed };
      finished = clip.durationTicks === 0 || (!options.loop && (direction === 'forward' ? cursor >= clip.durationTicks : cursor <= 0));
    },
    advance(deltaTicks): PlaybackSample | null {
      if (!Number.isFinite(deltaTicks) || deltaTicks < 0) throw new RangeError('Tick delta must be finite and non-negative.');
      if (!clip || !options || deltaTicks === 0 || clip.durationTicks === 0) return sample();
      const distance = deltaTicks * options.speed;
      if (!Number.isFinite(distance)) throw new RangeError('Playback distance is too large.');
      // Reduce before addition so large finite tick deltas do not overflow the cursor.
      const displacement = (options.loop ? distance % clip.durationTicks : distance) * (options.direction === 'forward' ? 1 : -1);
      if (options.loop) {
        cursor = ((cursor + displacement) % clip.durationTicks + clip.durationTicks) % clip.durationTicks;
        if (options.direction === 'reverse' && cursor === 0) cursor = clip.durationTicks;
        finished = false;
      } else {
        cursor = Math.max(0, Math.min(clip.durationTicks, cursor + displacement));
        finished = options.direction === 'forward' ? cursor === clip.durationTicks : cursor === 0;
      }
      return sample();
    },
    sample,
    clear(): void {
      clip = null;
      options = null;
      cursor = 0;
      finished = false;
    },
  };
  return { id: 'playback', status: 'ready', service };
}
