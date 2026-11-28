import type { FeatureSlot, RecordingService } from '../../contracts/index';

export function createRecordingFeature(): FeatureSlot<RecordingService> {
  return { id: 'recording', status: 'planned', reason: 'Movement capture is a separate development task.' };
}
