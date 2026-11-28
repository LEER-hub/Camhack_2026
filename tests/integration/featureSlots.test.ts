import { describe, expect, it } from 'vitest';
import { createFeatureSlots } from '../../src/game/createFeatureSlots';

describe('headless feature composition', () => {
  it('imports every mechanic without Phaser or a browser and reports its capability', () => {
    const slots = Object.values(createFeatureSlots());
    expect(slots.map((slot) => slot.id)).toEqual(['recording', 'playback', 'overlay', 'abilities']);
    for (const slot of slots) {
      expect(['planned', 'ready']).toContain(slot.status);
      if (slot.status === 'planned') {
        expect(slot.reason.length).toBeGreaterThan(0);
        expect('service' in slot).toBe(false);
      } else {
        expect(slot.service).toBeDefined();
      }
    }
  });
});
