import { FIXED_DELTA_SECONDS, type SimulationStep } from '../contracts/index';

/** Counts completed Arcade WORLD_STEP events. It never schedules or advances physics. */
export class SimulationClock {
  private tick = 0;

  advance(): SimulationStep {
    this.tick += 1;
    return { tick: this.tick, deltaSeconds: FIXED_DELTA_SECONDS };
  }

  current(): SimulationStep {
    return { tick: this.tick, deltaSeconds: FIXED_DELTA_SECONDS };
  }

  reset(): void {
    this.tick = 0;
  }
}
