import { describe, expect, it } from 'vitest';
import { SIMULATION_HZ } from '../../src/contracts/index';
import { SimulationClock } from '../../src/core/simulationClock';

describe('physics-event timebase', () => {
  it('counts physics steps independently of render frequency and resets for a new session', () => {
    const clock = new SimulationClock();
    const initial = clock.current();
    for (let i = 0; i < SIMULATION_HZ; i += 1) clock.advance();
    expect(clock.current().tick * clock.current().deltaSeconds).toBe(1);
    expect(initial.tick).toBe(0);
    clock.reset();
    expect(clock.advance()).toEqual({ tick: 1, deltaSeconds: 1 / SIMULATION_HZ });
  });
});
