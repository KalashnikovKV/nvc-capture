import { MAX_RECORDING_DURATION_SEC } from '@/lib/capture-zone';
import { shouldTriggerAutoStop } from '@/lib/capture-session';

describe('capture-session', () => {
  it('triggers auto stop once at max duration while recording', () => {
    expect(
      shouldTriggerAutoStop({
        enabled: true,
        isRecording: true,
        durationSec: MAX_RECORDING_DURATION_SEC,
        alreadyTriggered: false,
      }),
    ).toBe(true);

    expect(
      shouldTriggerAutoStop({
        enabled: true,
        isRecording: true,
        durationSec: MAX_RECORDING_DURATION_SEC,
        alreadyTriggered: true,
      }),
    ).toBe(false);
  });

  it('does not trigger auto stop before max duration or when disabled', () => {
    expect(
      shouldTriggerAutoStop({
        enabled: true,
        isRecording: true,
        durationSec: MAX_RECORDING_DURATION_SEC - 1,
        alreadyTriggered: false,
      }),
    ).toBe(false);

    expect(
      shouldTriggerAutoStop({
        enabled: false,
        isRecording: true,
        durationSec: MAX_RECORDING_DURATION_SEC,
        alreadyTriggered: false,
      }),
    ).toBe(false);

    expect(
      shouldTriggerAutoStop({
        enabled: true,
        isRecording: false,
        durationSec: MAX_RECORDING_DURATION_SEC,
        alreadyTriggered: false,
      }),
    ).toBe(false);
  });
});
