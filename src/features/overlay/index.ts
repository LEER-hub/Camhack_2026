import type { FeatureSlot, OverlayService } from '../../contracts/index';

export function createOverlayFeature(): FeatureSlot<OverlayService> {
  return { id: 'overlay', status: 'planned', reason: 'Combining ghost tracks is a separate development task.' };
}
