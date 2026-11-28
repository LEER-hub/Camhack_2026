import { createAbilitiesFeature } from '../features/abilities/index';
import { createOverlayFeature } from '../features/overlay/index';
import { createPlaybackFeature } from '../features/playback/index';
import { createRecordingFeature } from '../features/recording/index';

/** Only this composition layer imports multiple feature implementations. */
export function createFeatureSlots() {
  return {
    recording: createRecordingFeature(),
    playback: createPlaybackFeature(),
    overlay: createOverlayFeature(),
    abilities: createAbilitiesFeature(),
  };
}
