import { MAX_RECORDING_DURATION_SEC } from '@/lib/capture-zone';

export function shouldTriggerAutoStop(params: {
  enabled: boolean;
  isRecording: boolean;
  durationSec: number;
  alreadyTriggered: boolean;
}): boolean {
  if (!params.isRecording || !params.enabled || params.alreadyTriggered) {
    return false;
  }

  return params.durationSec >= MAX_RECORDING_DURATION_SEC;
}
