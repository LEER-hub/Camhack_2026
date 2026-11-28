/** Shared public API. Keep this file independent of Phaser, the DOM and feature code. */
export const SIMULATION_HZ = 60 as const;
export const FIXED_DELTA_SECONDS = 1 / SIMULATION_HZ;

/** World coordinates: pixels, origin top-left; velocity: pixels/second. */
export interface Vec2 {
  readonly x: number;
  readonly y: number;
}

export interface SimulationStep {
  /** Session tick; initial state is tick 0, first completed physics step is 1. */
  readonly tick: number;
  readonly deltaSeconds: number;
}

export interface PlayerInput {
  readonly moveX: -1 | 0 | 1;
  /** Edge-triggered and consumed by sample(). */
  readonly jumpPressed: boolean;
  readonly resetPressed: boolean;
}

export interface InputController {
  sample(): PlayerInput;
  clear(): void;
  destroy(): void;
}

export interface PlayerSnapshot {
  /** Player/body center in world pixels. */
  readonly position: Vec2;
  readonly velocity: Vec2;
  readonly grounded: boolean;
  readonly facing: -1 | 1;
}

export interface PlayerController {
  setInput(input: PlayerInput): void;
  /** Return copied numeric data, never a live body/vector reference. */
  snapshot(): PlayerSnapshot;
  reset(position: Vec2): void;
  destroy(): void;
}

export interface PlatformDefinition {
  readonly id: string;
  /** Top-left corner, unlike the center coordinates used by Phaser rectangles. */
  readonly position: Vec2;
  readonly size: { readonly width: number; readonly height: number };
}

export interface LevelDefinition {
  readonly id: string;
  readonly size: { readonly width: number; readonly height: number };
  /** Player center in world coordinates. */
  readonly spawn: Vec2;
  readonly platforms: readonly PlatformDefinition[];
}

export interface RecordingFrame {
  /** Clip-relative integer tick, consecutive from 0 through durationTicks. */
  readonly tick: number;
  readonly snapshot: PlayerSnapshot;
}

export interface MovementClip {
  readonly version: 1;
  readonly id: string;
  readonly sampleRateHz: typeof SIMULATION_HZ;
  /** frames.length - 1; a stationary one-frame clip has duration 0. */
  readonly durationTicks: number;
  readonly frames: readonly RecordingFrame[];
}

export interface RecordingService {
  /** Begin at relative tick 0. A second start replaces the in-progress take. */
  start(id: string, initial: PlayerSnapshot): void;
  /** Called once after each physics step; ignored while idle. */
  capture(snapshot: PlayerSnapshot): void;
  /** Idle returns null; stopping emits an immutable numeric snapshot. */
  stop(): MovementClip | null;
  getState(): 'idle' | 'recording';
  reset(): void;
}

export interface PlaybackOptions {
  readonly trackId: string;
  readonly direction: 'forward' | 'reverse';
  /** Finite, strictly positive; 1 = original speed. Never scale world physics. */
  readonly speed: number;
  readonly loop: boolean;
  /** Translation applied to recorded world positions. */
  readonly offset: Vec2;
}

export interface PlaybackSample {
  readonly trackId: string;
  readonly clipId: string;
  /** May be fractional when interpolating. */
  readonly sourceTick: number;
  readonly snapshot: PlayerSnapshot;
  readonly finished: boolean;
}

/**
 * One service instance per ghost track; no dynamic body or input re-simulation.
 * Lerp position/velocity; discrete fields use the lower source frame (including
 * the exact final frame). Preserve recorded facing. Scale velocity by signed
 * speed, except held endpoints and duration-0 clips have zero velocity.
 * With a constant rate, distance e and duration D > 0, looping samples e % D
 * forward and D - (e % D) in reverse. Rate changes preserve the current cursor;
 * subsequent advances accumulate signed distance from there. Duration-0 clips
 * are stationary and finished. advance(0) preserves the loaded/current pose.
 */
export interface PlaybackService {
  /** Invalid clips/options throw RangeError; load samples the initial endpoint. */
  load(clip: MovementClip, options: PlaybackOptions): void;
  /**
   * Validate before mutation (RangeError for invalid rates), then preserve cursor
   * and position while updating derived velocity. Unloaded is a no-op after
   * validation. Reversing a held endpoint resumes if it can travel inward.
   */
  setRate(direction: PlaybackOptions['direction'], speed: number): void;
  /** Finite non-negative tick delta, otherwise RangeError. Non-looping tracks hold the endpoint. */
  advance(deltaTicks: number): PlaybackSample | null;
  sample(): PlaybackSample | null;
  clear(): void;
}

/** Neutral overlap evidence; ability rules belong to the abilities module. */
export interface OverlaySignal {
  /** 'overlay:' + sorted source IDs, individually encodeURIComponent-encoded, joined with '+'. */
  readonly id: string;
  /** Distinct track IDs, sorted by JavaScript string comparison (not locale). */
  readonly sourceTrackIds: readonly string[];
  /** Arithmetic mean of the member player centers. */
  readonly position: Vec2;
  /** Initial policy: integer count of distinct member tracks, at least 2. */
  readonly intensity: number;
}

export interface OverlayService {
  /**
   * Initial policy: ignore finished tracks; connect centers within <=32 pixels
   * Euclidean distance; emit one signal per connected component of >=2 tracks.
   * Duplicate track IDs throw RangeError. Return signals sorted by signal ID.
   * Pure value inputs/outputs, stable results regardless of input track order.
   */
  evaluate(samples: readonly PlaybackSample[]): readonly OverlaySignal[];
  reset(): void;
}

/** Initial effect vocabulary, implemented in a later task. */
export type AbilityEffect =
  | { readonly kind: 'impulse'; readonly velocityDelta: Vec2 }
  | {
      readonly kind: 'platform';
      readonly id: string;
      /** Top-left corner, matching PlatformDefinition. */
      readonly position: Vec2;
      readonly size: { readonly width: number; readonly height: number };
    };

export interface AbilityService {
  /**
   * Initial rule: each signal with intensity >=2 yields a 96x12 platform at
   * { x: signal.position.x - 48, y: signal.position.y }, id 'platform:' + signal.id.
   * Sort by platform ID; repeated calls return the same values. The scene later
   * reconciles effects by ID; resolve never creates bodies or accumulates effects.
   */
  resolve(signals: readonly OverlaySignal[], player: PlayerSnapshot): readonly AbilityEffect[];
  reset(): void;
}

export type FeatureId = 'recording' | 'playback' | 'overlay' | 'abilities';

export type TimelineCommand =
  | { readonly type: 'record' | 'play' | 'clear' }
  | { readonly type: 'direction'; readonly direction: 'forward' | 'reverse' }
  | { readonly type: 'speed'; readonly speed: number }
  | { readonly type: 'seek'; readonly tick: number };

export interface TimelineState {
  readonly recording: boolean;
  readonly clipCount: number;
  readonly durationTicks: number;
  readonly cursorTick: number;
  readonly playing: boolean;
  readonly direction: 'forward' | 'reverse';
  readonly speed: number;
  readonly message: string;
  readonly won: boolean;
}

/** Planned features have no callable service, so a placeholder cannot silently succeed. */
export type FeatureSlot<T> =
  | { readonly id: FeatureId; readonly status: 'planned'; readonly reason: string }
  | { readonly id: FeatureId; readonly status: 'ready'; readonly service: T };
