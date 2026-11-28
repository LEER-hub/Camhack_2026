import { describe, expect, it } from 'vitest';
import { createRecordingFeature } from './index';

function fixture(x = 10) {
  return {
    position: { x, y: 20 },
    velocity: { x: 260, y: -480 },
    grounded: false,
    facing: 1 as const,
  };
}

function recorder() {
  const feature = createRecordingFeature();
  if (feature.status !== 'ready') throw new Error('Recorder must be ready');
  return feature.service;
}

describe('movement recording', () => {
  it('ignores idle captures and stops, and starts with a valid zero-duration clip', () => {
    const service = recorder();
    service.capture(fixture());
    expect(service.getState()).toBe('idle');
    expect(service.stop()).toBeNull();
    service.start('still', fixture());
    expect(service.getState()).toBe('recording');
    expect(service.stop()).toMatchObject({ id: 'still', version: 1, sampleRateHz: 60, durationTicks: 0, frames: [{ tick: 0, snapshot: fixture() }] });
    expect(service.getState()).toBe('idle');
    expect(service.stop()).toBeNull();
  });

  it('captures consecutive relative ticks and includes the final state', () => {
    const service = recorder();
    service.start('jump', fixture(10));
    service.capture(fixture(14));
    service.capture(fixture(18));
    const clip = service.stop();
    expect(clip?.durationTicks).toBe(2);
    expect(clip?.frames.map((frame) => frame.tick)).toEqual([0, 1, 2]);
    expect(clip?.frames.map((frame) => frame.snapshot.position.x)).toEqual([10, 14, 18]);
    expect(JSON.parse(JSON.stringify(clip))).toEqual(clip);
  });

  it('copies numeric state at capture and freezes every exposed nested value', () => {
    const service = recorder();
    const initial = fixture();
    service.start('copied', initial);
    initial.position.x = 90;
    service.capture(initial);
    initial.velocity.y = 999;
    initial.position.x = 120;
    const clip = service.stop();
    expect(clip?.frames[0]?.snapshot.position.x).toBe(10);
    expect(clip?.frames[1]?.snapshot.position.x).toBe(90);
    expect(clip?.frames[1]?.snapshot.velocity.y).toBe(-480);
    expect(Object.isFrozen(clip)).toBe(true);
    expect(Object.isFrozen(clip?.frames)).toBe(true);
    for (const frame of clip?.frames ?? []) {
      expect(Object.isFrozen(frame)).toBe(true);
      expect(Object.isFrozen(frame.snapshot)).toBe(true);
      expect(Object.isFrozen(frame.snapshot.position)).toBe(true);
      expect(Object.isFrozen(frame.snapshot.velocity)).toBe(true);
    }
  });

  it('replaces an active take and keeps completed clips independent of later takes', () => {
    const service = recorder();
    service.start('discarded', fixture(0));
    service.capture(fixture(5));
    service.start('replacement', fixture(100));
    const first = service.stop();
    service.start('later', fixture(200));
    service.capture(fixture(205));
    const second = service.stop();
    expect(first?.id).toBe('replacement');
    expect(first?.frames).toHaveLength(1);
    expect(first?.frames[0]?.snapshot.position.x).toBe(100);
    expect(second?.frames).toHaveLength(2);
    expect(second?.id).toBe('later');
  });

  it('reset discards the take and subsequent recordings restart at zero', () => {
    const service = recorder();
    service.start('discarded', fixture());
    service.capture(fixture(30));
    service.reset();
    service.reset();
    service.capture(fixture(50));
    expect(service.getState()).toBe('idle');
    expect(service.stop()).toBeNull();
    service.start('fresh', fixture(60));
    expect(service.stop()?.frames.map((frame) => frame.tick)).toEqual([0]);
  });
});
