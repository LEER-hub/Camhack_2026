import { describe, expect, it } from 'vitest';
import type { MovementClip, PlaybackOptions } from '../../contracts/index';
import { createPlaybackFeature } from './index';

function clip(): MovementClip {
  return {
    version: 1, id: 'take', sampleRateHz: 60, durationTicks: 2,
    frames: [0, 1, 2].map((tick) => ({
      tick,
      snapshot: {
        position: { x: tick * 10, y: tick * 20 },
        velocity: { x: 60, y: -120 },
        grounded: tick === 2,
        facing: tick === 2 ? -1 : 1,
      },
    })),
  };
}

function options(overrides: Partial<PlaybackOptions> = {}): PlaybackOptions {
  return { trackId: 'ghost', direction: 'forward', speed: 1, loop: false, offset: { x: 5, y: 10 }, ...overrides };
}

function playback() {
  const slot = createPlaybackFeature();
  if (slot.status !== 'ready') throw new Error('Playback must be ready');
  return slot.service;
}

describe('trajectory playback', () => {
  it('is unloaded until load and validates advance/rate changes even while unloaded', () => {
    const service = playback();
    expect(service.sample()).toBeNull();
    expect(service.advance(1)).toBeNull();
    service.setRate('reverse', 2);
    expect(service.sample()).toBeNull();
    expect(() => service.setRate('forward', 0)).toThrow(RangeError);
    expect(() => service.advance(-1)).toThrow(RangeError);
    expect(() => service.advance(Infinity)).toThrow(RangeError);
  });

  it('interpolates positions/velocity while keeping lower-frame discrete state', () => {
    const service = playback();
    service.load(clip(), options({ speed: 0.5 }));
    expect(service.sample()?.sourceTick).toBe(0);
    const state = service.advance(1);
    expect(state?.sourceTick).toBe(0.5);
    expect(state?.snapshot).toEqual({ position: { x: 10, y: 20 }, velocity: { x: 30, y: -60 }, grounded: false, facing: 1 });
    expect(service.advance(3)?.snapshot).toEqual({ position: { x: 25, y: 50 }, velocity: { x: 0, y: 0 }, grounded: true, facing: -1 });
    expect(service.advance(100)?.finished).toBe(true);
  });

  it('loads reverse at the final endpoint, preserves facing and signs scaled velocity', () => {
    const service = playback();
    service.load(clip(), options({ direction: 'reverse', speed: 2 }));
    expect(service.sample()).toMatchObject({ sourceTick: 2, finished: false, snapshot: { facing: -1, velocity: { x: -120, y: 240 } } });
    expect(service.advance(0.5)?.sourceTick).toBe(1);
    expect(service.advance(0.5)).toMatchObject({ sourceTick: 0, finished: true, snapshot: { velocity: { x: 0, y: 0 } } });
  });

  it('preserves pose during rate changes and can reverse inward from a held endpoint', () => {
    const service = playback();
    service.load(clip(), options());
    service.advance(1);
    const before = service.sample();
    service.setRate('reverse', 0.5);
    expect(service.sample()?.snapshot.position).toEqual(before?.snapshot.position);
    expect(service.sample()?.sourceTick).toBe(1);
    expect(service.advance(0)).toEqual(service.sample());
    expect(service.advance(2)?.finished).toBe(true);
    service.setRate('forward', 2);
    expect(service.sample()?.finished).toBe(false);
    expect(service.advance(0.5)?.sourceTick).toBe(1);
    const valid = service.sample();
    expect(() => service.setRate('forward', NaN)).toThrow(RangeError);
    expect(service.sample()).toEqual(valid);
  });

  it('wraps exact loop boundaries consistently in both directions', () => {
    const forward = playback();
    forward.load(clip(), options({ loop: true }));
    expect(forward.advance(2)).toMatchObject({ sourceTick: 0, finished: false });
    expect(forward.advance(5)?.sourceTick).toBe(1);
    const reverse = playback();
    reverse.load(clip(), options({ loop: true, direction: 'reverse' }));
    expect(reverse.advance(0)?.sourceTick).toBe(2);
    expect(reverse.advance(2)).toMatchObject({ sourceTick: 2, finished: false });
    expect(reverse.advance(2.5)?.sourceTick).toBe(1.5);
  });

  it('keeps single-frame clips stationary and finished even with looping', () => {
    const service = playback();
    const source = clip();
    service.load({ ...source, durationTicks: 0, frames: source.frames.slice(0, 1) }, options({ loop: true }));
    expect(service.advance(100)).toMatchObject({ sourceTick: 0, finished: true, snapshot: { velocity: { x: 0, y: 0 } } });
    service.setRate('reverse', 5);
    expect(service.sample()?.finished).toBe(true);
  });

  it('copies source state/options and returns independent samples', () => {
    const source = clip();
    const requested = options();
    const service = playback();
    service.load(source, requested);
    // Test runtime callers that mutate their own values after handing them over.
    Object.assign(source.frames[0]?.snapshot.position ?? {}, { x: 500 });
    Object.assign(requested.offset, { x: 700 });
    Object.assign(service.sample()?.snapshot.position ?? {}, { x: 900 });
    expect(service.sample()?.snapshot.position.x).toBe(5);
    service.clear();
    service.clear();
    expect(service.sample()).toBeNull();
  });

  it('rejects invalid clips/options atomically without replacing the loaded track', () => {
    const service = playback();
    service.load(clip(), options());
    const before = service.sample();
    const source = clip();
    for (const invalid of [
      { ...source, frames: [] },
      { ...source, durationTicks: -1 },
      { ...source, frames: source.frames.map((frame) => ({ ...frame, tick: 99 })) },
      { ...source, frames: source.frames.map((frame) => ({ ...frame, snapshot: { ...frame.snapshot, position: { x: NaN, y: 0 } } })) },
    ]) {
      expect(() => service.load(invalid, options())).toThrow(RangeError);
      expect(service.sample()).toEqual(before);
    }
    expect(() => service.load(source, options({ speed: -1 }))).toThrow(RangeError);
    expect(() => service.load(source, options({ offset: { x: 0, y: Infinity } }))).toThrow(RangeError);
    expect(service.sample()).toEqual(before);
  });
});
