import type { AbilityService, FeatureSlot } from '../../contracts/index';

export function createAbilitiesFeature(): FeatureSlot<AbilityService> {
  return { id: 'abilities', status: 'ready', service: {
    resolve(signals) {
      return signals.filter(signal => signal.intensity >= 2).map(signal => ({
        kind: 'platform' as const, id: 'platform:' + signal.id,
        position: { x: signal.position.x - 48, y: signal.position.y }, size: { width: 96, height: 12 },
      })).sort((a,b) => a.id < b.id ? -1 : a.id > b.id ? 1 : 0);
    }, reset(): void {},
  } };
}
