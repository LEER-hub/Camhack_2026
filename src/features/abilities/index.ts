import type { AbilityService, FeatureSlot } from '../../contracts/index';

export function createAbilitiesFeature(): FeatureSlot<AbilityService> {
  return { id: 'abilities', status: 'planned', reason: 'Overlay ability rules are a separate development task.' };
}
