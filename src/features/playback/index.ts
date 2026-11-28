import type { FeatureSlot, PlaybackService } from '../../contracts/index';

export function createPlaybackFeature(): FeatureSlot<PlaybackService> {
  return { id: 'playback', status: 'planned', reason: 'Reverse and speed playback are a separate development task.' };
}
